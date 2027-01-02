// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyPractice, type LoadedCatalog } from './catalog';
import { ConfigError, IntegrityError, StaleError } from './errors';
import { writeAtomic } from './fs';
import { practiceFromMarkdown } from './frontmatter';
import { canonicalJson } from './hash';
import {
  manifestSha256,
  validateManifest,
  writeManifest,
  type Binding,
  type Manifest,
  type Mode,
  type Waiver,
} from './manifest';
import type { Resolution, ResolvedPractice } from './resolve';
import type { Keyword, Rule } from './rules';
import { semverLevel } from './semver';
import { resolvePracticeUrl, type Transport } from './transport';
import { listVendored, pruneVendored, readVendored, vendoredPath, writeVendored } from './vendored';

export interface LockedPractice {
  version: string;
  status: string;
  content_hash: string;
  file_sha256: string;
  vendored: string;
  md_url: string;
  domain: string;
  roles: string[];
  stage: string[];
  review_by: string;
  rules: Rule[];
  mode: Mode;
  tighten: number[];
  enforce: Binding[];
  selected_by: string[];
}

export interface Lock {
  lockfileVersion: 1;
  manifest_sha256: string;
  catalog: { url: string; version: number; taxonomy_version: string; generated: string };
  practices: Record<string, LockedPractice>;
  waivers: Waiver[];
}

export interface PlanLockOptions {
  root: string;
  manifest: Manifest;
  manifestRaw: string;
  catalog: LoadedCatalog;
  resolution: Resolution;
  existing: Lock | null;
  transport: Transport;
  upgrade: boolean;
  upgradePractice?: string;
  allowMajor: boolean;
  today?: string;
}

export interface LockPlan {
  lock: Lock;
  changed: boolean;
  added: string[];
  removed: string[];
  upgraded: string[];
  kept: string[];
  fetched: Map<string, { raw: string }>;
  prune: string[];
  manifest: Manifest;
  manifestRaw: string;
  manifestChanged: boolean;
  warnings: string[];
}

export interface LockApplyResult {
  changed: boolean;
  added: string[];
  removed: string[];
  upgraded: string[];
  kept: string[];
  fetched: string[];
  deleted: string[];
  warnings: string[];
}

export interface ApplyHooks {
  writeVendored?: typeof writeVendored;
  pruneVendored?: typeof pruneVendored;
}

const ID = /^BP-\d{4}$/;
const HASH = /^sha256:[0-9a-f]{64}$/;
const HEX = /^[0-9a-f]{64}$/;
const SEMVER = /^\d+\.\d+\.\d+$/;
const KEYWORDS: Keyword[] = ['MUST', 'SHOULD', 'MAY'];
const MODES: Mode[] = ['enforce', 'advise', 'off'];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function reqStr(v: unknown, path: string): string {
  if (typeof v !== 'string') throw new ConfigError(`lock: ${path} must be a string`);
  return v;
}

function reqInt(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new ConfigError(`lock: ${path} must be a positive integer`);
  return v;
}

function strArray(v: unknown, path: string): string[] {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new ConfigError(`lock: ${path} must be an array of strings`);
  return v as string[];
}

function validateLockedPractice(id: string, v: unknown): LockedPractice {
  const path = `practices.${id}`;
  if (!isObject(v)) throw new ConfigError(`lock: ${path} must be an object`);
  const version = reqStr(v.version, `${path}.version`);
  if (!SEMVER.test(version)) throw new ConfigError(`lock: ${path}.version is not semver`);
  const content_hash = reqStr(v.content_hash, `${path}.content_hash`);
  if (!HASH.test(content_hash)) throw new ConfigError(`lock: ${path}.content_hash is not sha256:<64 hex>`);
  const file_sha256 = reqStr(v.file_sha256, `${path}.file_sha256`);
  if (!HEX.test(file_sha256)) throw new ConfigError(`lock: ${path}.file_sha256 is not 64 hex`);
  const vendored = reqStr(v.vendored, `${path}.vendored`);
  if (vendored !== vendoredPath(id, version)) {
    throw new IntegrityError(`lock: ${path}.vendored is ${vendored}; expected ${vendoredPath(id, version)}`);
  }
  if (!Array.isArray(v.rules)) throw new ConfigError(`lock: ${path}.rules must be an array`);
  const rules: Rule[] = v.rules.map((r, i) => {
    if (!isObject(r)) throw new ConfigError(`lock: ${path}.rules[${i}] must be an object`);
    const n = reqInt(r.n, `${path}.rules[${i}].n`);
    const keyword = reqStr(r.keyword, `${path}.rules[${i}].keyword`);
    if (!KEYWORDS.includes(keyword as Keyword)) throw new ConfigError(`lock: ${path}.rules[${i}].keyword is not MUST|SHOULD|MAY`);
    if (n !== i + 1) throw new ConfigError(`lock: ${path}.rules are not sequential from 1`);
    return { n, keyword: keyword as Keyword };
  });
  if (!Array.isArray(v.tighten) || v.tighten.some((x) => typeof x !== 'number' || !Number.isInteger(x) || x < 1)) {
    throw new ConfigError(`lock: ${path}.tighten must be an array of positive integers`);
  }
  if (!Array.isArray(v.enforce)) throw new ConfigError(`lock: ${path}.enforce must be an array`);
  const enforce: Binding[] = v.enforce.map((b, i) => {
    if (!isObject(b)) throw new ConfigError(`lock: ${path}.enforce[${i}] must be an object`);
    return { rule: reqInt(b.rule, `${path}.enforce[${i}].rule`), check: reqStr(b.check, `${path}.enforce[${i}].check`) };
  });
  const mode = reqStr(v.mode, `${path}.mode`);
  if (!MODES.includes(mode as Mode)) throw new ConfigError(`lock: ${path}.mode is not enforce|advise|off`);
  return {
    version,
    status: reqStr(v.status, `${path}.status`),
    content_hash,
    file_sha256,
    vendored,
    md_url: reqStr(v.md_url, `${path}.md_url`),
    domain: reqStr(v.domain, `${path}.domain`),
    roles: strArray(v.roles, `${path}.roles`),
    stage: strArray(v.stage, `${path}.stage`),
    review_by: reqStr(v.review_by, `${path}.review_by`),
    rules,
    mode: mode as Mode,
    tighten: v.tighten as number[],
    enforce,
    selected_by: strArray(v.selected_by, `${path}.selected_by`),
  };
}

function validateWaiver(v: unknown, i: number): Waiver {
  const path = `waivers[${i}]`;
  if (!isObject(v)) throw new ConfigError(`lock: ${path} must be an object`);
  const practice = reqStr(v.practice, `${path}.practice`);
  if (!ID.test(practice)) throw new ConfigError(`lock: ${path}.practice is not BP-NNNN`);
  const rule = reqInt(v.rule, `${path}.rule`);
  return {
    practice,
    rule,
    reason: reqStr(v.reason, `${path}.reason`),
    expires: reqStr(v.expires, `${path}.expires`),
    approved_by: reqStr(v.approved_by, `${path}.approved_by`),
  };
}

function validateLock(v: unknown): Lock {
  if (!isObject(v)) throw new ConfigError('lock: the file is not a JSON object');
  if (v.lockfileVersion !== 1) throw new ConfigError('lock: lockfileVersion must be 1');
  const manifest_sha256 = reqStr(v.manifest_sha256, 'manifest_sha256');
  if (!HEX.test(manifest_sha256)) throw new ConfigError('lock: manifest_sha256 is not 64 hex');
  if (!isObject(v.catalog)) throw new ConfigError('lock: catalog must be an object');
  const catalog = {
    url: reqStr(v.catalog.url, 'catalog.url'),
    version: v.catalog.version as number,
    taxonomy_version: reqStr(v.catalog.taxonomy_version, 'catalog.taxonomy_version'),
    generated: reqStr(v.catalog.generated, 'catalog.generated'),
  };
  if (catalog.version !== 1) throw new ConfigError('lock: catalog.version must be 1');
  if (!isObject(v.practices)) throw new ConfigError('lock: practices must be an object');
  const practices: Record<string, LockedPractice> = {};
  for (const [id, p] of Object.entries(v.practices)) {
    if (!ID.test(id)) throw new ConfigError(`lock: practice id ${JSON.stringify(id)} is not BP-NNNN`);
    practices[id] = validateLockedPractice(id, p);
  }
  if (!Array.isArray(v.waivers)) throw new ConfigError('lock: waivers must be an array');
  const waivers = v.waivers.map((w, i) => validateWaiver(w, i));
  return { lockfileVersion: 1, manifest_sha256, catalog, practices, waivers };
}

export async function readLock(root: string): Promise<Lock | null> {
  const path = join(root, 'agentpractices.lock.json');
  if (!existsSync(path)) return null;
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new ConfigError(`lock: invalid JSON: ${(e as Error).message}`);
  }
  return validateLock(data);
}

export function serializeLock(lock: Lock): string {
  return canonicalJson(lock);
}

export function locksEqual(a: Lock, b: Lock, opts: { ignoreCatalogMetadata?: boolean } = {}): boolean {
  const norm = (l: Lock) => {
    const copy = JSON.parse(JSON.stringify(l)) as Lock;
    if (opts.ignoreCatalogMetadata) {
      delete (copy.catalog as Partial<Lock['catalog']>).generated;
      delete (copy.catalog as Partial<Lock['catalog']>).taxonomy_version;
    }
    return serializeLock(copy);
  };
  return norm(a) === norm(b);
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

interface Job {
  res: ResolvedPractice;
  mode: 'fetch' | 'keep';
  existing?: LockedPractice;
  level?: 'none' | 'patch' | 'minor' | 'major';
}

function invalidateMajor(m: Manifest, id: string): { manifest: Manifest; changed: boolean; tightened: number; bound: number; waivers: number } {
  const cfg = m.practice[id];
  const dropped = m.waiver.filter((w) => w.practice === id);
  const tightened = cfg?.tighten.length ?? 0;
  const bound = cfg?.enforce.length ?? 0;
  if (!tightened && !bound && !dropped.length) return { manifest: m, changed: false, tightened: 0, bound: 0, waivers: 0 };
  const practice = { ...m.practice };
  if (cfg) practice[id] = { ...cfg, tighten: [], enforce: [] };
  return {
    manifest: { ...m, practice, waiver: m.waiver.filter((w) => w.practice !== id) },
    changed: true,
    tightened,
    bound,
    waivers: dropped.length,
  };
}

export async function planLock(opts: PlanLockOptions): Promise<LockPlan> {
  const { root, catalog, resolution, existing, transport } = opts;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  let manifest = opts.manifest;
  let manifestChanged = false;
  const warnings = [...resolution.warnings];
  const added: string[] = [];
  const upgraded: string[] = [];
  const kept: string[] = [];
  const fetched = new Map<string, { raw: string }>();
  const removed = existing
    ? Object.keys(existing.practices).filter((id) => !resolution.practices.some((p) => p.entry.id === id))
    : [];

  const jobs: Job[] = [];
  for (const res of resolution.practices) {
    const entry = res.entry;
    const ex = existing?.practices[entry.id];
    if (!ex) {
      jobs.push({ res, mode: 'fetch' });
      continue;
    }
    const level = semverLevel(ex.version, entry.version);
    if (level === 'older') {
      throw new IntegrityError(`${entry.id}: catalogue version ${entry.version} is older than the locked ${ex.version}`);
    }
    const canUpgrade = opts.upgrade && (!opts.upgradePractice || opts.upgradePractice === entry.id);
    if (level !== 'none' && canUpgrade) {
      const policy = opts.manifest.update[level];
      const policyAllows = policy === 'auto' || policy === 'pr';
      if (level === 'major' && !policyAllows && !opts.allowMajor) {
        throw new StaleError(`${entry.id}: ${ex.version} -> ${entry.version} is a major change; pass --allow major`);
      }
      if (level !== 'major' && !policyAllows) {
        warnings.push(`${entry.id}: ${level} update ${ex.version} -> ${entry.version} skipped; policy ${policy}`);
      } else {
        jobs.push({ res, mode: 'fetch', existing: ex, level });
        continue;
      }
    }
    if (level === 'none' && entry.content_hash !== ex.content_hash) {
      throw new IntegrityError(`${entry.id}@${entry.version}: catalogue content hash changed under an unchanged version`);
    }
    if (level === 'none') {
      const expectedUrl = resolvePracticeUrl(entry.md_url, catalog.catalogUrl);
      if (ex.md_url !== expectedUrl) {
        throw new IntegrityError(`${entry.id}@${entry.version}: lock md_url ${ex.md_url} does not match the catalogue's ${expectedUrl}`);
      }
    }
    try {
      await readVendored(root, existing!, entry.id);
      jobs.push({ res, mode: 'keep', existing: ex, level });
    } catch {
      if (level !== 'none') {
        throw new IntegrityError(`${entry.id}@${ex.version}: vendored file is missing or corrupt and the catalogue only serves ${entry.version}`);
      }
      jobs.push({ res, mode: 'fetch', existing: ex, level: 'none' });
    }
  }

  const toFetch = jobs.filter((j) => j.mode === 'fetch');
  const fetchedResults = await mapPool(toFetch, 8, async (job) => {
    const entry = job.res.entry;
    const url = resolvePracticeUrl(entry.md_url, catalog.catalogUrl);
    const raw = await transport.get(url);
    const verified = verifyPractice(raw, entry);
    return { job, url, raw, verified };
  });
  const fetchedById = new Map(fetchedResults.map((f) => [f.job.res.entry.id, f]));

  const entries: Record<string, LockedPractice> = {};
  for (const job of jobs) {
    const res = job.res;
    const entry = res.entry;
    const id = entry.id;
    if (job.mode === 'keep' && job.existing) {
      const ex = job.existing;
      entries[id] = {
        ...ex,
        ...(job.level === 'none'
          ? { status: entry.status, domain: entry.domain, roles: entry.roles, stage: entry.stage, review_by: entry.review_by }
          : {}),
        mode: res.mode,
        tighten: res.tighten,
        enforce: res.enforce,
        selected_by: res.selectedBy,
      };
      kept.push(id);
      continue;
    }

    const f = fetchedById.get(id);
    if (!f) throw new Error(`planLock: ${id} was not fetched`);
    let tighten = res.tighten;
    let enforce = res.enforce;
    if (job.existing && job.level === 'major') {
      const invalidation = invalidateMajor(manifest, id);
      manifest = invalidation.manifest;
      manifestChanged = manifestChanged || invalidation.changed;
      if (invalidation.changed) {
        tighten = [];
        enforce = [];
        warnings.push(
          `major upgrade of ${id} removed ${invalidation.tightened} tighten entries, ${invalidation.bound} bindings and ${invalidation.waivers} waivers; re-confirm them`,
        );
      }
      upgraded.push(id);
    } else if (job.existing) {
      if (job.level === 'none') kept.push(id);
      else upgraded.push(id);
    } else {
      added.push(id);
    }

    entries[id] = {
      version: entry.version,
      status: entry.status,
      content_hash: entry.content_hash,
      file_sha256: f.verified.fileSha256,
      vendored: vendoredPath(id, entry.version),
      md_url: f.url,
      domain: entry.domain,
      roles: entry.roles,
      stage: entry.stage,
      review_by: entry.review_by,
      rules: f.verified.rules,
      mode: res.mode,
      tighten,
      enforce,
      selected_by: res.selectedBy,
    };
    fetched.set(id, { raw: f.raw });
  }

  for (const [id, p] of Object.entries(entries)) {
    for (const n of p.tighten) {
      const rule = p.rules.find((r) => r.n === n);
      if (!rule) throw new ConfigError(`${id}: tighten names missing rule ${n}`);
      if (rule.keyword !== 'SHOULD') throw new ConfigError(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
    }
    for (const b of p.enforce) {
      if (!p.rules.some((r) => r.n === b.rule)) throw new ConfigError(`${id}: binding names missing rule ${b.rule}`);
    }
  }
  // #406, interim (owner decision 2027-01-01): until selecting a blueprint installs its members
  // (`select.blueprints`), lock warns when a selected blueprint has members missing from the lock.
  // A warning only — the lock, the vendored files and the exit code do not change. A member the
  // manifest excludes with a reason is left out: excluding it is the recorded decision not to
  // install it. A member that is missing because it is draft while the channel is adopted says so.
  // The members come from the version the lock will hold: when the plan keeps an older blueprint
  // version than the catalogue (no --upgrade, or the update policy blocks it), they are read from
  // that version's verified vendored page, because the lock file records no members of its own. If
  // that page cannot be read, the warning says the member list could not be checked — a newer
  // member list is never used without saying so (#406 review).
  const excludedIds = new Set(resolution.excluded.map((e) => e.id));
  for (const job of jobs) {
    const res = job.res;
    const id = res.entry.id;
    let composes = res.entry.composes;
    if (job.mode === 'keep' && job.level !== undefined && job.level !== 'none' && job.existing) {
      try {
        composes = practiceFromMarkdown(await readVendored(root, existing!, id)).composes;
      } catch {
        warnings.push(
          `blueprint ${id}: the member list could not be checked; the lock holds ${job.existing.version} and its vendored page could not be read`,
        );
        continue;
      }
    }
    if (!composes?.length) continue;
    const missing: string[] = [];
    for (const slot of composes) {
      for (const m of slot.members) {
        if (m.id in entries || excludedIds.has(m.id)) continue;
        const entry = catalog.byId.get(m.id);
        missing.push(
          entry?.status === 'draft' && manifest.channel !== 'include-draft'
            ? `${m.id} (draft; the manifest channel is "adopted")`
            : m.id,
        );
      }
    }
    if (missing.length) {
      warnings.push(`blueprint ${id} has members missing from the lock: ${missing.join(', ')}`);
    }
  }
  for (const w of manifest.waiver) {
    const p = entries[w.practice];
    if (!p) throw new ConfigError(`waiver names ${w.practice}, which is not selected`);
    const rule = p.rules.find((r) => r.n === w.rule);
    if (!rule) throw new ConfigError(`waiver for ${w.practice} names missing rule ${w.rule}`);
    if (rule.keyword !== 'MUST') throw new ConfigError(`waiver for ${w.practice} rule ${w.rule} is ${rule.keyword}, not MUST`);
  }
  validateManifest(manifest, { today });

  const proposedRaw = manifestChanged ? writeManifest(manifest) : opts.manifestRaw;
  const practices: Record<string, LockedPractice> = {};
  for (const id of Object.keys(entries).sort()) practices[id] = entries[id];
  const waivers = [...manifest.waiver].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);

  const identity = (ps: Record<string, LockedPractice>) =>
    Object.entries(ps).map(([id, p]) => `${id}@${p.version}@${p.content_hash}`).sort().join('\n');
  const preserve = !!existing && existing.catalog.url === catalog.catalogUrl && identity(existing.practices) === identity(practices);
  const lock: Lock = {
    lockfileVersion: 1,
    manifest_sha256: manifestSha256(proposedRaw),
    catalog: {
      url: catalog.catalogUrl,
      version: catalog.catalog.version,
      taxonomy_version: preserve ? existing!.catalog.taxonomy_version : catalog.catalog.taxonomy_version,
      generated: preserve ? existing!.catalog.generated : catalog.catalog.generated,
    },
    practices,
    waivers,
  };
  const changed = !existing || !locksEqual(lock, existing);
  const referenced = new Set(Object.values(practices).map((p) => p.vendored.split('/').pop()!));
  const prune = listVendored(root)
    .filter((name) => !referenced.has(name))
    .map((name) => `.agentpractices/${name}`);

  return {
    lock,
    changed,
    added,
    removed,
    upgraded,
    kept,
    fetched,
    prune,
    manifest,
    manifestRaw: proposedRaw,
    manifestChanged,
    warnings,
  };
}

export async function applyLock(plan: LockPlan, root: string, hooks: ApplyHooks = {}): Promise<LockApplyResult> {
  const write = hooks.writeVendored ?? writeVendored;
  const prune = hooks.pruneVendored ?? pruneVendored;
  const warnings = [...plan.warnings];
  const deleted: string[] = [];
  const toWrite = [...plan.fetched.entries()];
  if (!plan.changed && toWrite.length === 0 && plan.prune.length === 0) {
    return { changed: false, added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept, fetched: [], deleted, warnings };
  }
  for (const [id, f] of toWrite) await write(root, id, plan.lock.practices[id].version, f.raw);
  if (plan.changed) writeAtomic(join(root, 'agentpractices.lock.json'), serializeLock(plan.lock));
  try {
    deleted.push(...(await prune(root, plan.lock)));
  } catch (e) {
    warnings.push(`prune failed: ${(e as Error).message}; extra vendored files remain`);
  }
  return {
    changed: plan.changed,
    added: plan.added,
    removed: plan.removed,
    upgraded: plan.upgraded,
    kept: plan.kept,
    fetched: [...plan.fetched.keys()],
    deleted,
    warnings,
  };
}
