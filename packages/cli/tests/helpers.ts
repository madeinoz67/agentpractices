// author: Stephen Eaton
// Shared test fixtures: a temp repo with a file:// catalogue, valid practice Markdown and a manifest.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCatalog, type Catalog, type CatalogEntry } from '../src/lib/catalog';
import { practiceFromMarkdown } from '../src/lib/frontmatter';
import { contentHash } from '../src/lib/hash';
import { applyLock, planLock, readLock } from '../src/lib/lock';
import { parseManifest, writeManifest, type Manifest } from '../src/lib/manifest';
import { resolveSelection } from '../src/lib/resolve';
import { createTransport, type Transport } from '../src/lib/transport';

export interface PracticeSpec {
  id: string;
  version: string;
  status?: string;
  domain?: string;
  roles?: string[];
  stage?: string[];
  body?: string;
  superseded_by?: string | null;
  /** `type` frontmatter; the helpers default every practice to a guideline. */
  type?: string;
  /** Blueprint slots and members (#399); emitted as `composes` frontmatter and kept on the entry. */
  composes?: { slot: string; members: { id: string; phase: number; need: string; why: string }[] }[];
}

const DEFAULT_BODY = '## Rules\n\n1. **MUST** do the thing.\n2. **SHOULD** do the other thing.\n';

export const practiceMd = (s: PracticeSpec): string => {
  const status = s.status ?? 'adopted';
  const roles = (s.roles ?? ['implementer']).join(', ');
  const stage = (s.stage ?? ['build']).join(', ');
  const superseded = s.superseded_by == null ? 'null' : JSON.stringify(s.superseded_by);
  const composes = (s.composes ?? []).map((c) => [
    `  - slot: ${c.slot}`,
    '    members:',
    ...c.members.map((m) => `      - { id: ${m.id}, phase: ${m.phase}, need: ${m.need}, why: ${JSON.stringify(m.why)} }`),
  ]).flat();
  return [
    '---',
    `id: ${s.id}`,
    `title: ${s.id} title`,
    `description: ${s.id} description.`,
    `domain: ${s.domain ?? 'D.SWE.CLI'}`,
    `type: ${s.type ?? 'guideline'}`,
    `roles: [${roles}]`,
    `stage: [${stage}]`,
    `status: ${status}`,
    `version: ${s.version}`,
    'updated: 2026-12-01',
    'reviewed: 2026-12-01',
    'review_by: 2027-12-01',
    'related: []',
    `superseded_by: ${superseded}`,
    'sources: []',
    ...(composes.length ? ['composes:', ...composes] : []),
    '---',
    '',
    s.body ?? DEFAULT_BODY,
  ].join('\n');
};

export const entryFromSpec = (s: PracticeSpec): CatalogEntry => {
  const p = practiceFromMarkdown(practiceMd(s));
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    domain: p.domain,
    type: p.type,
    roles: p.roles,
    stage: p.stage,
    status: p.status,
    version: p.version,
    updated: '2026-12-01',
    reviewed: '2026-12-01',
    review_by: '2027-12-01',
    related: [],
    superseded_by: s.superseded_by ?? null,
    sources: [],
    ...(s.composes === undefined ? {} : { composes: s.composes }),
    slug: `${s.id.toLowerCase()}-${s.version}`,
    content_hash: contentHash(p),
    domain_path: [],
    url: `https://example.test/${s.id}`,
    md_url: `md/${s.id}@${s.version}.md`,
    report_url: `https://example.test/${s.id}/report`,
  };
};

export interface Repo {
  root: string;
  catalogUrl: string;
  transport: Transport;
  manifest: Manifest;
  manifestRaw: string;
  cleanup(): void;
}

function writeRepoFiles(root: string, specs: PracticeSpec[]): { catalogUrl: string; transport: Transport } {
  mkdirSync(root, { recursive: true });
  const mdDir = join(root, 'md');
  rmSync(mdDir, { recursive: true, force: true });
  mkdirSync(mdDir, { recursive: true });
  const entries = specs.map(entryFromSpec);
  for (const s of specs) writeFileSync(join(mdDir, `${s.id}@${s.version}.md`), practiceMd(s));
  const catalog: Catalog = {
    version: 1,
    taxonomy_version: '0.0.0',
    generated: '2026-12-06T00:00:00.000Z',
    base_url: 'https://example.test/',
    count: entries.length,
    practices: entries,
  };
  writeFileSync(join(root, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  const catalogUrl = pathToFileURL(join(root, 'catalog.json')).href;
  return { catalogUrl, transport: createTransport(catalogUrl, { quiet: true }) };
}

export function makeRepo(specs: PracticeSpec[]): Repo {
  const root = mkdtempSync(join(tmpdir(), 'ap-cli-'));
  const { catalogUrl, transport } = writeRepoFiles(root, specs);
  const manifest = parseManifest(
    `schema = 1\ncatalog = "${catalogUrl}"\nchannel = "include-draft"\n\n[select]\ninclude = [${specs
      .map((s) => `"${s.id}"`)
      .join(', ')}]\n`,
  );
  const manifestRaw = writeManifest(manifest);
  writeFileSync(join(root, 'agentpractices.toml'), manifestRaw);
  return { root, catalogUrl, transport, manifest, manifestRaw, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

export function updateRepo(repo: Repo, specs: PracticeSpec[]): Repo {
  const { catalogUrl, transport } = writeRepoFiles(repo.root, specs);
  return { ...repo, catalogUrl, transport };
}

export function manifestFor(repo: Repo, body: string): { manifest: Manifest; manifestRaw: string } {
  const raw = `schema = 1\ncatalog = "${repo.catalogUrl}"\n${body}`;
  const manifest = parseManifest(raw);
  const manifestRaw = writeManifest(manifest);
  writeFileSync(join(repo.root, 'agentpractices.toml'), manifestRaw);
  return { manifest, manifestRaw };
}

/** Write a minimal taxonomy beside a test catalogue, so filter vocabulary is known. */
export function writeTaxonomy(root: string, domains: string[]): void {
  const facets = {
    role: ['any', 'orchestrator', 'planner', 'implementer', 'reviewer', 'researcher'].map((id) => ({ id })),
    stage: ['plan', 'build', 'verify', 'operate'].map((id) => ({ id })),
    type: ['guideline'].map((id) => ({ id })),
    status: ['draft', 'adopted', 'deprecated'].map((id) => ({ id })),
  };
  writeFileSync(
    join(root, 'taxonomy.json'),
    JSON.stringify({ version: '0.0.0', domains: domains.map((id) => ({ id, label: id, children: [] })), facets }, null, 2) + '\n',
  );
}

/** Lock a test repo with a given manifest, and make the manifest file match it. */
export async function lockRepo(repo: Repo, manifest = repo.manifest, manifestRaw = repo.manifestRaw): Promise<void> {
  const catalog = await loadCatalog(repo.catalogUrl, repo.transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root: repo.root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing: await readLock(repo.root),
    transport: repo.transport,
    upgrade: false,
    allowMajor: false,
    today: '2026-12-06',
  });
  await applyLock(plan, repo.root);
  writeFileSync(join(repo.root, 'agentpractices.toml'), manifestRaw);
}
