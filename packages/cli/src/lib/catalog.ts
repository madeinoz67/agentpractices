// author: Stephen Eaton
import { ConfigError, IntegrityError, NetworkError } from './errors';
import { practiceFromMarkdown, type ParsedPractice } from './frontmatter';
import { contentHash as computeContentHash, sha256Hex, type HashableComposes, type HashableComposesMember } from './hash';
import { parseRules, type Rule } from './rules';
import { parseSemver } from './semver';
import type { Transport } from './transport';

export interface CatalogSource {
  title: string;
  url: string;
  note?: string;
}

export interface CatalogEntry {
  id: string;
  title: string;
  description: string;
  domain: string;
  type: string;
  roles: string[];
  stage: string[];
  status: string;
  version: string;
  updated: string;
  reviewed?: string;
  review_by: string;
  related: string[];
  superseded_by: string | null;
  sources: CatalogSource[];
  /** Blueprint members (#399); absent on every other type. */
  composes?: HashableComposes[];
  slug: string;
  content_hash: string;
  domain_path: string[];
  url: string;
  md_url: string;
  report_url: string;
}

export interface Catalog {
  version: number;
  taxonomy_version: string;
  generated: string;
  base_url?: string;
  count: number;
  practices: CatalogEntry[];
}

export interface DomainNode {
  id: string;
  label: string;
  children: DomainNode[];
}

export interface TaxonomyJson {
  version: string;
  domains: DomainNode[];
  facets: Record<string, { id: string }[]>;
}

export interface Vocabulary {
  domains: string[];
  roles: string[];
  stages: string[];
}

export interface LoadedCatalog {
  catalog: Catalog;
  taxonomy: TaxonomyJson | null;
  vocabulary: Vocabulary;
  byId: Map<string, CatalogEntry>;
  catalogUrl: string;
  warnings: string[];
}

const ID = /^BP-\d{4}$/;
const HASH = /^sha256:[0-9a-f]{64}$/;
const DOMAIN = /^D(\.[A-Z]{2,4}){1,3}$/;
const STAGES = ['plan', 'build', 'verify', 'operate'];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function reqStr(v: unknown, path: string): string {
  if (typeof v !== 'string') throw new IntegrityError(`catalogue: ${path} must be a string`);
  return v;
}

function strArray(v: unknown, path: string): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
    throw new IntegrityError(`catalogue: ${path} must be an array of strings`);
  }
  return v as string[];
}

function parseSource(v: unknown, path: string): CatalogSource {
  if (!isObject(v)) throw new IntegrityError(`catalogue: ${path} must be an object`);
  const title = reqStr(v.title, `${path}.title`);
  const url = reqStr(v.url, `${path}.url`);
  const note = v.note === undefined ? undefined : reqStr(v.note, `${path}.note`);
  return { title, url, ...(note === undefined ? {} : { note }) };
}

function parseComposesMember(v: unknown, path: string): HashableComposesMember {
  if (!isObject(v)) throw new IntegrityError(`catalogue: ${path} must be an object`);
  if (typeof v.phase !== 'number' || !Number.isInteger(v.phase) || v.phase < 1) {
    throw new IntegrityError(`catalogue: ${path}.phase must be a positive integer`);
  }
  return {
    id: reqStr(v.id, `${path}.id`),
    phase: v.phase,
    need: reqStr(v.need, `${path}.need`),
    why: reqStr(v.why, `${path}.why`),
  };
}

function parseComposes(v: unknown, path: string): HashableComposes[] {
  if (!Array.isArray(v)) throw new IntegrityError(`catalogue: ${path} must be an array`);
  return v.map((c, i): HashableComposes => {
    if (!isObject(c)) throw new IntegrityError(`catalogue: ${path}[${i}] must be an object`);
    const slot = reqStr(c.slot, `${path}[${i}].slot`);
    if (!Array.isArray(c.members) || c.members.length === 0) {
      throw new IntegrityError(`catalogue: ${path}[${i}].members must be a non-empty array`);
    }
    return { slot, members: c.members.map((m, j) => parseComposesMember(m, `${path}[${i}].members[${j}]`)) };
  });
}

function parseEntry(v: unknown, i: number): CatalogEntry {
  const path = `practices[${i}]`;
  if (!isObject(v)) throw new IntegrityError(`catalogue: ${path} must be an object`);
  const id = reqStr(v.id, `${path}.id`);
  if (!ID.test(id)) throw new IntegrityError(`catalogue: ${path}.id ${JSON.stringify(id)} is not BP-NNNN`);
  const version = reqStr(v.version, `${path}.version`);
  if (!parseSemver(version)) throw new IntegrityError(`catalogue: ${id}.version ${JSON.stringify(version)} is not semver`);
  const contentHash = reqStr(v.content_hash, `${path}.content_hash`);
  if (!HASH.test(contentHash)) throw new IntegrityError(`catalogue: ${id}.content_hash is not sha256:<64 hex>`);

  if (!Array.isArray(v.sources)) throw new IntegrityError(`catalogue: ${id}.sources must be an array`);
  const sources = v.sources.map((s, j) => parseSource(s, `${id}.sources[${j}]`));

  return {
    id,
    title: reqStr(v.title, `${path}.title`),
    description: reqStr(v.description, `${path}.description`),
    domain: reqStr(v.domain, `${path}.domain`),
    type: reqStr(v.type, `${path}.type`),
    roles: strArray(v.roles, `${path}.roles`),
    stage: strArray(v.stage, `${path}.stage`),
    status: reqStr(v.status, `${path}.status`),
    version,
    updated: reqStr(v.updated, `${path}.updated`),
    ...(v.reviewed === undefined ? {} : { reviewed: reqStr(v.reviewed, `${path}.reviewed`) }),
    review_by: reqStr(v.review_by, `${path}.review_by`),
    related: strArray(v.related, `${path}.related`),
    superseded_by: v.superseded_by == null ? null : reqStr(v.superseded_by, `${path}.superseded_by`),
    sources,
    ...(v.composes === undefined ? {} : { composes: parseComposes(v.composes, `${id}.composes`) }),
    slug: reqStr(v.slug, `${path}.slug`),
    content_hash: contentHash,
    domain_path: strArray(v.domain_path, `${path}.domain_path`),
    url: reqStr(v.url, `${path}.url`),
    md_url: reqStr(v.md_url, `${path}.md_url`),
    report_url: reqStr(v.report_url, `${path}.report_url`),
  };
}

export function parseCatalog(raw: string): Catalog {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new NetworkError(`catalogue is not JSON: ${(e as Error).message}`);
  }
  if (!isObject(data)) throw new IntegrityError('catalogue is not a JSON object');
  if (data.version !== 1) throw new ConfigError(`unsupported catalogue version ${JSON.stringify(data.version)}`);
  const taxonomy_version = reqStr(data.taxonomy_version, 'taxonomy_version');
  const generated = reqStr(data.generated, 'generated');
  if (!Array.isArray(data.practices)) throw new IntegrityError('catalogue: practices must be an array');
  if (data.count !== data.practices.length) {
    throw new IntegrityError(`catalogue: count ${data.count} does not match ${data.practices.length} practices`);
  }
  const practices = data.practices.map((p, i) => parseEntry(p, i));
  const seen = new Set<string>();
  for (const p of practices) {
    if (seen.has(p.id)) throw new IntegrityError(`catalogue: duplicate practice ${p.id}`);
    seen.add(p.id);
  }
  return {
    version: 1,
    taxonomy_version,
    generated,
    ...(data.base_url === undefined ? {} : { base_url: reqStr(data.base_url, 'base_url') }),
    count: practices.length,
    practices,
  };
}

function parseDomainNode(v: unknown, path: string): DomainNode {
  if (!isObject(v)) throw new ConfigError(`taxonomy: ${path} must be an object`);
  const id = reqStr(v.id, `${path}.id`);
  if (!DOMAIN.test(id)) throw new ConfigError(`taxonomy: ${path}.id ${JSON.stringify(id)} is not D.*`);
  const label = reqStr(v.label, `${path}.label`);
  const children = v.children === undefined ? [] : v.children;
  if (!Array.isArray(children)) throw new ConfigError(`taxonomy: ${path}.children must be an array`);
  return { id, label, children: children.map((c, i) => parseDomainNode(c, `${path}.children[${i}]`)) };
}

export function parseTaxonomy(raw: string): TaxonomyJson {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new ConfigError(`taxonomy is not JSON: ${(e as Error).message}`);
  }
  if (!isObject(data)) throw new ConfigError('taxonomy is not a JSON object');
  const version = reqStr(data.version, 'taxonomy.version');
  if (!Array.isArray(data.domains)) throw new ConfigError('taxonomy.domains must be an array');
  const domains = data.domains.map((d, i) => parseDomainNode(d, `domains[${i}]`));
  const facets: Record<string, { id: string }[]> = {};
  if (data.facets !== undefined) {
    if (!isObject(data.facets)) throw new ConfigError('taxonomy.facets must be an object');
    for (const [name, values] of Object.entries(data.facets)) {
      if (!Array.isArray(values)) throw new ConfigError(`taxonomy.facets.${name} must be an array`);
      facets[name] = values.map((x, i) => {
        if (!isObject(x) || typeof x.id !== 'string') throw new ConfigError(`taxonomy.facets.${name}[${i}] must have an id`);
        return { id: x.id };
      });
    }
  }
  return { version, domains, facets };
}

export function flattenDomains(nodes: DomainNode[]): DomainNode[] {
  return nodes.flatMap((n) => [n, ...flattenDomains(n.children)]);
}

function buildVocabulary(catalog: Catalog, taxonomy: TaxonomyJson | null): Vocabulary {
  const domains = new Set<string>();
  const roles = new Set<string>(['any']);
  const stages = new Set<string>();
  if (taxonomy) {
    for (const d of flattenDomains(taxonomy.domains)) domains.add(d.id);
    for (const r of taxonomy.facets.role ?? []) roles.add(r.id);
    for (const s of taxonomy.facets.stage ?? []) stages.add(s.id);
  }
  for (const p of catalog.practices) {
    domains.add(p.domain);
    for (const r of p.roles) roles.add(r);
    for (const s of p.stage) stages.add(s);
  }
  if (!stages.size) for (const s of STAGES) stages.add(s);
  return { domains: [...domains].sort(), roles: [...roles].sort(), stages: [...stages].sort() };
}

export async function loadCatalog(catalogUrl: string, transport: Transport): Promise<LoadedCatalog> {
  const catalog = parseCatalog(await transport.get(catalogUrl, { maxBytes: 20 * 1024 * 1024 }));
  const warnings: string[] = [];
  let taxonomy: TaxonomyJson | null = null;
  try {
    const taxonomyUrl = new URL('taxonomy.json', catalogUrl).href;
    taxonomy = parseTaxonomy(await transport.get(taxonomyUrl));
  } catch (e) {
    warnings.push(`taxonomy.json unavailable (${(e as Error).message}); filters are validated from the catalogue only`);
  }
  const byId = new Map(catalog.practices.map((p) => [p.id, p]));
  return { catalog, taxonomy, vocabulary: buildVocabulary(catalog, taxonomy), byId, catalogUrl, warnings };
}

export interface VerifiedPractice {
  practice: ParsedPractice;
  rules: Rule[];
  fileSha256: string;
  contentHash: string;
}

/** Verify the served Markdown against the catalogue entry before anything is written. */
export function verifyPractice(raw: string, entry: CatalogEntry): VerifiedPractice {
  const practice = practiceFromMarkdown(raw);
  if (practice.id !== entry.id) throw new IntegrityError(`served ${practice.id} for ${entry.id}`);
  if (practice.version !== entry.version) {
    throw new IntegrityError(`${entry.id}: served version ${practice.version}, expected ${entry.version}`);
  }
  const hash = computeContentHash(practice);
  if (hash !== entry.content_hash) {
    throw new IntegrityError(`${entry.id}@${entry.version}: content hash ${hash} does not match the catalogue's ${entry.content_hash}`);
  }
  const rules = parseRules(raw);
  return { practice, rules, fileSha256: sha256Hex(raw), contentHash: hash };
}
