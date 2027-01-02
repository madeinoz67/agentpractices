// author: Stephen Eaton
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { loadCatalog } from '../catalog';
import { ConfigError, UsageError } from '../errors';
import { writeAtomic } from '../fs';
import { applyLock, planLock } from '../lock';
import { writeManifest, type Manifest, type Stage } from '../manifest';
import { writeJson, writeLine } from '../output';
import { resolveSelection } from '../resolve';
import { createTransport } from '../transport';

export interface ProposedSelect {
  domains: string[];
  roles: string[];
  stage: Stage[];
  channel: 'include-draft';
}

const has = (root: string, ...names: string[]) => names.some((name) => existsSync(join(root, name)));

/** A deterministic first guess at the practices that govern this repository. */
export function inspectRepo(root: string): ProposedSelect {
  const domains = new Set<string>(['D.AGT.*']);
  const stage: Stage[] = ['plan', 'build', 'verify'];

  if (
    has(
      root,
      'package.json',
      'tsconfig.json',
      'bun.lock',
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
      'pyproject.toml',
      'go.mod',
      'Cargo.toml',
      'pom.xml',
      'build.gradle',
      'src',
    )
  ) {
    domains.add('D.SWE.*');
  }
  if (has(root, 'AGENTS.md', 'CLAUDE.md', '.claude', 'skills', '.claude-plugin')) domains.add('D.AGT.*');
  if (has(root, '.github/workflows', 'Dockerfile', 'docker-compose.yml', 'deploy', 'fly.toml', 'wrangler.toml')) {
    domains.add('D.OPS.*');
    stage.push('operate');
  }
  if (has(root, 'SECURITY.md')) {
    domains.add('D.SEC.*');
  } else {
    try {
      if (readdirSync(join(root, '.github/workflows')).some((name) => /security/i.test(name))) domains.add('D.SEC.*');
    } catch {
      /* no workflows */
    }
  }
  if (has(root, 'docs', 'mkdocs.yml', 'astro.config.mjs', 'astro.config.ts', 'docusaurus.config.js')) {
    domains.add('D.DOC.*');
  }
  if (has(root, 'taxonomy')) domains.add('D.KNO.*');
  if (has(root, '.claude/agents', 'agents')) domains.add('D.MAS.*');

  return {
    domains: [...domains].sort(),
    roles: ['orchestrator', 'planner', 'implementer', 'reviewer'],
    stage,
    channel: 'include-draft',
  };
}

const GITATTR = [
  '# agentpractices: line endings are part of the hash',
  'agentpractices.toml text eol=lf',
  'agentpractices.lock.json text eol=lf',
  '.agentpractices/** text eol=lf',
];

/** The manifest, lock and vendored files are byte-hashed; keep LF in the working tree on every platform. */
function ensureGitattributes(root: string): boolean {
  const path = join(root, '.gitattributes');
  const existing = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const lines = existing.split('\n');
  const missing = GITATTR.filter((line) => !lines.includes(line));
  if (!missing.length) return false;
  const lead = existing && !existing.endsWith('\n') ? '\n' : '';
  const gap = existing ? '\n' : '';
  writeAtomic(path, existing + lead + gap + missing.join('\n') + '\n');
  return true;
}

function checkCatalogUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`--catalog ${JSON.stringify(value)} is not a URL`);
  }
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) {
    throw new ConfigError('--catalog must be an http(s) or file URL');
  }
  return url.href;
}

export async function runInit(parsed: ParsedArgv): Promise<number> {
  const { globals, flags } = parsed;
  if ((flags.get('pr') ?? []).includes('true')) {
    throw new UsageError('init --pr is phase 2; open the pull request yourself');
  }

  const root = globals.root;
  const manifestPath = join(root, 'agentpractices.toml');
  const lockPath = join(root, 'agentpractices.lock.json');
  if (existsSync(manifestPath) || existsSync(lockPath)) {
    throw new ConfigError('this repository is already initialized (agentpractices.toml or agentpractices.lock.json exists)');
  }

  const catalogUrl = checkCatalogUrl(flags.get('catalog')?.[0] ?? 'https://agentpractices.dev/catalog.json');
  const proposed = inspectRepo(root);
  const manifest: Manifest = {
    schema: 1,
    catalog: catalogUrl,
    channel: 'include-draft',
    select: { domains: proposed.domains, roles: proposed.roles, stage: proposed.stage, include: [], exclude: [], blueprints: [] },
    update: { patch: 'auto', minor: 'pr', major: 'manual' },
    roles: {},
    practice: {},
    blueprint: {},
    waiver: [],
  };
  const manifestRaw = writeManifest(manifest);

  const transport = createTransport(manifest.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json,
  });
  const catalog = await loadCatalog(manifest.catalog, transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing: null,
    transport,
    upgrade: false,
    allowMajor: false,
    today: new Date().toISOString().slice(0, 10),
  });

  const practices = Object.entries(plan.lock.practices).map(([id, p]) => ({
    id,
    version: p.version,
    vendored: p.vendored,
  }));
  const draft = practices.filter((p) => plan.lock.practices[p.id].status === 'draft').length;
  const warnings = () => {
    for (const w of plan.warnings) process.stderr.write(`agentpractices: warning: ${w}\n`);
  };

  if (globals.dryRun) {
    if (globals.json) {
      writeJson({
        command: 'init',
        manifest: 'agentpractices.toml',
        lock: 'agentpractices.lock.json',
        practices,
        gitattributes: false,
        dryRun: true,
      });
    } else {
      writeLine(manifestRaw.trimEnd());
      writeLine(`would lock ${practices.length} practices (${draft} draft): ${practices.map((p) => `${p.id}@${p.version}`).join(', ')}`);
    }
    warnings();
    return 0;
  }

  const hadVendored = existsSync(join(root, '.agentpractices'));
  writeAtomic(manifestPath, manifestRaw);
  try {
    await applyLock(plan, root);
  } catch (e) {
    rmSync(manifestPath, { force: true });
    rmSync(lockPath, { force: true });
    if (!hadVendored) {
      rmSync(join(root, '.agentpractices'), { recursive: true, force: true });
    } else {
      for (const id of plan.fetched.keys()) rmSync(join(root, plan.lock.practices[id].vendored), { force: true });
    }
    throw e;
  }

  let wroteGitattributes = false;
  try {
    wroteGitattributes = ensureGitattributes(root);
  } catch (e) {
    plan.warnings.push(`could not write .gitattributes: ${(e as Error).message}`);
  }

  if (globals.json) {
    writeJson({
      command: 'init',
      manifest: 'agentpractices.toml',
      lock: 'agentpractices.lock.json',
      practices,
      gitattributes: wroteGitattributes,
      dryRun: false,
    });
  } else if (!globals.quiet) {
    writeLine(
      `initialized: ${practices.length} practices (${draft} draft); wrote agentpractices.toml, agentpractices.lock.json and ${practices.length} vendored files${wroteGitattributes ? '; pinned LF line endings in .gitattributes' : ''}`,
    );
  }
  warnings();
  return 0;
}
