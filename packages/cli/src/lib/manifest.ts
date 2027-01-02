// author: Stephen Eaton
import { ConfigError } from './errors';
import { sha256Hex } from './hash';

export type Mode = 'enforce' | 'advise' | 'off';
export type Policy = 'auto' | 'pr' | 'manual';
export type Stage = 'plan' | 'build' | 'verify' | 'operate';
export type Channel = 'adopted' | 'include-draft';

export interface Binding {
  rule: number;
  check: string;
}

export interface PracticeConfig {
  mode: Mode;
  reason?: string;
  tighten: number[];
  enforce: Binding[];
}

export interface Waiver {
  practice: string;
  rule: number;
  reason: string;
  expires: string;
  approved_by: string;
}

/** Per-blueprint tuning for `select.blueprints` (#406): the phase stop and the optional switch. */
export interface BlueprintConfig {
  /** Install the members with `phase` less than or equal to this number. Default 1. */
  phase: number;
  /** Also install the optional members inside the stop. Default false. */
  optional: boolean;
}

export interface Manifest {
  schema: 1;
  catalog: string;
  channel: Channel;
  select: { domains: string[]; roles: string[]; stage: Stage[]; include: string[]; exclude: string[]; blueprints: string[] };
  update: { patch: Policy; minor: Policy; major: Policy };
  roles: Record<string, string[]>;
  practice: Record<string, PracticeConfig>;
  /** Tuning for the blueprints in `select.blueprints`; an ID there with no table uses the defaults. */
  blueprint: Record<string, BlueprintConfig>;
  waiver: Waiver[];
}

const ID = /^BP-\d{4}$/;
const DOMAIN = /^D(\.[A-Z]{2,4}){1,3}(\.\*)?$/;
const CHECK = /^(reviewer|(ci|lint|hook|test):.+)$/;
const STAGES: Stage[] = ['plan', 'build', 'verify', 'operate'];
const POLICIES: Policy[] = ['auto', 'pr', 'manual'];
const MODES: Mode[] = ['enforce', 'advise', 'off'];
const CHANNELS: Channel[] = ['adopted', 'include-draft'];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function checkKeys(obj: Record<string, unknown>, allowed: string[], path: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw new ConfigError(`${path}: unknown key ${key}`);
  }
}

function oneOf<T extends string>(v: unknown, values: readonly T[], path: string): T {
  if (typeof v !== 'string' || !values.includes(v as T)) {
    throw new ConfigError(`${path} must be one of ${values.join(', ')}`);
  }
  return v as T;
}

function nonEmpty(v: unknown, path: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new ConfigError(`${path} must be a non-empty string`);
  return v;
}

function strArray(v: unknown, path: string): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ConfigError(`${path} must be an array`);
  const out = v.map((x) => {
    if (typeof x !== 'string') throw new ConfigError(`${path} must contain strings`);
    return x;
  });
  if (new Set(out).size !== out.length) throw new ConfigError(`${path} contains a duplicate`);
  return out;
}

function positiveInt(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new ConfigError(`${path} must be a positive integer`);
  }
  return v;
}

function intArray(v: unknown, path: string): number[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ConfigError(`${path} must be an array`);
  const out = v.map((x, i) => positiveInt(x, `${path}[${i}]`));
  if (new Set(out).size !== out.length) throw new ConfigError(`${path} contains a duplicate`);
  return out;
}

function parseBindings(v: unknown, path: string): Binding[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ConfigError(`${path} must be an array`);
  return v.map((b, i) => {
    const p = `${path}[${i}]`;
    if (!isObject(b)) throw new ConfigError(`${p} must be an inline table`);
    checkKeys(b, ['rule', 'check'], p);
    const rule = positiveInt(b.rule, `${p}.rule`);
    if (typeof b.check !== 'string' || !CHECK.test(b.check)) {
      throw new ConfigError(`${p}.check must be reviewer or ci|lint|hook|test:<name>`);
    }
    return { rule, check: b.check };
  });
}

function parsePracticeConfig(id: string, v: unknown): PracticeConfig {
  const path = `practice."${id}"`;
  if (!isObject(v)) throw new ConfigError(`${path} must be a table`);
  checkKeys(v, ['mode', 'reason', 'tighten', 'enforce'], path);
  const mode = v.mode === undefined ? 'enforce' : oneOf(v.mode, MODES, `${path}.mode`);
  const reason = v.reason === undefined ? undefined : nonEmpty(v.reason, `${path}.reason`);
  if (mode === 'off' && !reason) throw new ConfigError(`${path}.reason is required when mode = "off"`);
  const tighten = intArray(v.tighten, `${path}.tighten`);
  const enforce = parseBindings(v.enforce, `${path}.enforce`);
  return { mode, ...(reason === undefined ? {} : { reason }), tighten, enforce };
}

function parseSelect(v: unknown): Manifest['select'] {
  if (v === undefined) return { domains: [], roles: [], stage: [], include: [], exclude: [], blueprints: [] };
  if (!isObject(v)) throw new ConfigError('manifest.select must be a table');
  checkKeys(v, ['domains', 'roles', 'stage', 'include', 'exclude', 'blueprints'], 'select');
  const domains = strArray(v.domains, 'select.domains');
  for (const d of domains) if (!DOMAIN.test(d)) throw new ConfigError(`select.domains: ${d} is not a D.* filter`);
  const roles = strArray(v.roles, 'select.roles');
  for (const r of roles) if (!r.trim()) throw new ConfigError('select.roles must contain non-empty strings');
  const stage = strArray(v.stage, 'select.stage') as Stage[];
  for (const s of stage) {
    if (!STAGES.includes(s)) throw new ConfigError(`select.stage: ${s} is not plan|build|verify|operate`);
  }
  const include = strArray(v.include, 'select.include');
  const exclude = strArray(v.exclude, 'select.exclude');
  for (const id of [...include, ...exclude]) {
    if (!ID.test(id)) throw new ConfigError(`select.include/exclude: ${id} is not BP-NNNN`);
  }
  const blueprints = strArray(v.blueprints, 'select.blueprints');
  for (const id of blueprints) {
    if (!ID.test(id)) throw new ConfigError(`select.blueprints: ${id} is not BP-NNNN`);
  }
  return { domains, roles, stage, include, exclude, blueprints };
}

/** The `[blueprint."BP-NNNN"]` tables: the phase stop and the optional switch for one selected blueprint (#406). */
function parseBlueprint(v: unknown, select: Manifest['select']): Record<string, BlueprintConfig> {
  if (v === undefined) return {};
  if (!isObject(v)) throw new ConfigError('manifest.blueprint must be a table');
  const out: Record<string, BlueprintConfig> = {};
  for (const [id, cfg] of Object.entries(v)) {
    const path = `blueprint."${id}"`;
    if (!ID.test(id)) throw new ConfigError(`blueprint: ${id} is not BP-NNNN`);
    if (!select.blueprints.includes(id)) {
      throw new ConfigError(`${path}: ${id} is configured here, but it is not in select.blueprints`);
    }
    if (!isObject(cfg)) throw new ConfigError(`${path} must be a table`);
    checkKeys(cfg, ['phase', 'optional'], path);
    const phase = cfg.phase === undefined ? 1 : positiveInt(cfg.phase, `${path}.phase`);
    if (typeof cfg.optional !== 'undefined' && typeof cfg.optional !== 'boolean') {
      throw new ConfigError(`${path}.optional must be true or false`);
    }
    out[id] = { phase, optional: cfg.optional ?? false };
  }
  return out;
}

function parseUpdate(v: unknown): Manifest['update'] {
  if (v === undefined) return { patch: 'auto', minor: 'pr', major: 'manual' };
  if (!isObject(v)) throw new ConfigError('manifest.update must be a table');
  checkKeys(v, ['patch', 'minor', 'major'], 'update');
  return {
    patch: v.patch === undefined ? 'auto' : oneOf(v.patch, POLICIES, 'update.patch'),
    minor: v.minor === undefined ? 'pr' : oneOf(v.minor, POLICIES, 'update.minor'),
    major: v.major === undefined ? 'manual' : oneOf(v.major, POLICIES, 'update.major'),
  };
}

function parseRoles(v: unknown): Record<string, string[]> {
  if (v === undefined) return {};
  if (!isObject(v)) throw new ConfigError('manifest.roles must be a table');
  const out: Record<string, string[]> = {};
  for (const [role, agents] of Object.entries(v)) {
    if (!role.trim()) throw new ConfigError('roles: role name must be non-empty');
    out[role] = strArray(agents, `roles.${role}`);
    if (!out[role].length) throw new ConfigError(`roles.${role} must name at least one agent`);
  }
  return out;
}

function parsePractices(v: unknown): Record<string, PracticeConfig> {
  if (v === undefined) return {};
  if (!isObject(v)) throw new ConfigError('manifest.practice must be a table');
  const out: Record<string, PracticeConfig> = {};
  for (const [id, cfg] of Object.entries(v)) {
    if (!ID.test(id)) throw new ConfigError(`practice: ${id} is not BP-NNNN`);
    out[id] = parsePracticeConfig(id, cfg);
  }
  return out;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function validDay(s: string): boolean {
  const m = ISO_DAY.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function plusMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  if (dt.getUTCDate() !== d) dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}

function parseWaiver(v: unknown, i: number): Waiver {
  const path = `waiver[${i}]`;
  if (!isObject(v)) throw new ConfigError(`${path} must be a table`);
  checkKeys(v, ['practice', 'rule', 'reason', 'expires', 'approved_by'], path);
  if (typeof v.practice !== 'string' || !ID.test(v.practice)) {
    throw new ConfigError(`${path}.practice must be BP-NNNN`);
  }
  const rule = positiveInt(v.rule, `${path}.rule`);
  const reason = nonEmpty(v.reason, `${path}.reason`);
  if (typeof v.expires !== 'string') throw new ConfigError(`${path}.expires: quote the date as "YYYY-MM-DD"`);
  if (!validDay(v.expires)) throw new ConfigError(`${path}.expires must be a real YYYY-MM-DD date`);
  const approved_by = nonEmpty(v.approved_by, `${path}.approved_by`);
  return { practice: v.practice, rule, reason, expires: v.expires, approved_by };
}

function parseWaivers(v: unknown): Waiver[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ConfigError('manifest.waiver must be an array of tables ([[waiver]])');
  const out = v.map((w, i) => parseWaiver(w, i));
  const seen = new Set<string>();
  for (const w of out) {
    const key = `${w.practice}:${w.rule}`;
    if (seen.has(key)) throw new ConfigError(`waiver: duplicate for ${w.practice} rule ${w.rule}`);
    seen.add(key);
  }
  return out;
}

export function parseManifest(raw: string): Manifest {
  let data: unknown;
  try {
    data = Bun.TOML.parse(raw);
  } catch (e) {
    throw new ConfigError(`invalid TOML: ${(e as Error).message}`);
  }
  if (!isObject(data)) throw new ConfigError('manifest must be a TOML table');
  checkKeys(data, ['schema', 'catalog', 'channel', 'select', 'update', 'roles', 'practice', 'blueprint', 'waiver'], 'manifest');

  if (data.schema !== 1) throw new ConfigError('manifest.schema must be 1');
  if (typeof data.catalog !== 'string') throw new ConfigError('manifest.catalog must be a URL');
  let url: URL;
  try {
    url = new URL(data.catalog);
  } catch {
    throw new ConfigError('manifest.catalog must be a URL');
  }
  if (!['https:', 'http:', 'file:'].includes(url.protocol)) {
    throw new ConfigError('manifest.catalog must be an http(s) or file URL');
  }

  const channel = data.channel === undefined ? 'adopted' : oneOf(data.channel, CHANNELS, 'manifest.channel');
  const select = parseSelect(data.select);
  const update = parseUpdate(data.update);
  const roles = parseRoles(data.roles);
  const practice = parsePractices(data.practice);
  const blueprint = parseBlueprint(data.blueprint, select);
  const waiver = parseWaivers(data.waiver);

  const overlap = select.include.filter((id) => select.exclude.includes(id));
  if (overlap.length) throw new ConfigError(`select.include and select.exclude both name ${overlap.join(', ')}`);
  for (const id of select.exclude) {
    const cfg = practice[id];
    if (!cfg || cfg.mode !== 'off' || !cfg.reason?.trim()) {
      throw new ConfigError(`select.exclude: ${id} needs [practice."${id}"] with mode = "off" and a reason`);
    }
  }
  // #406: a blueprint is installed through select.blueprints, so an exclusion or mode "off" on it
  // would say yes and no at once. Reject it here, where both halves are in hand.
  for (const id of select.blueprints) {
    if (select.exclude.includes(id)) {
      throw new ConfigError(`select.blueprints and select.exclude both name ${id}`);
    }
    if (practice[id]?.mode === 'off') {
      throw new ConfigError(`select.blueprints names ${id}, but its practice table has mode = "off"`);
    }
  }

  return { schema: 1, catalog: data.catalog, channel, select, update, roles, practice, blueprint, waiver };
}

/** Time-dependent checks, kept separate so parsing is deterministic. */
export function validateManifest(m: Manifest, opts: { today?: string } = {}): void {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const limit = plusMonths(today, 12);
  for (const w of m.waiver) {
    if (w.expires <= today) throw new ConfigError(`waiver ${w.practice} rule ${w.rule} expired on ${w.expires}`);
    if (w.expires > limit) {
      throw new ConfigError(`waiver ${w.practice} rule ${w.rule} expires after ${limit}; the maximum is 12 months`);
    }
  }
}

const q = (s: string) => JSON.stringify(s);
const arr = (xs: string[]) => `[${xs.map(q).join(', ')}]`;

export function writeManifest(m: Manifest): string {
  const lines: string[] = [
    '# agentpractices manifest — hand-edited intent. agentpractices.lock.json is generated; never edit it.',
    '',
    'schema = 1',
    `catalog = ${q(m.catalog)}`,
    `channel = ${q(m.channel)}`,
    '# "adopted" keeps draft practices out; "include-draft" lets the filters select them.',
  ];

  const select: Array<[string, string[]]> = [
    ['domains', m.select.domains],
    ['roles', m.select.roles],
    ['stage', m.select.stage],
    ['include', m.select.include],
    ['exclude', m.select.exclude],
    ['blueprints', m.select.blueprints],
  ];
  if (select.some(([, v]) => v.length)) {
    lines.push('', '[select]');
    for (const [key, value] of select) if (value.length) lines.push(`${key} = ${arr(value)}`);
  }

  lines.push('', '[update]');
  lines.push(`patch = ${q(m.update.patch)}`);
  lines.push(`minor = ${q(m.update.minor)}`);
  lines.push(`major = ${q(m.update.major)}`);

  const roleNames = Object.keys(m.roles).sort();
  if (roleNames.length) {
    lines.push('', '[roles]');
    for (const role of roleNames) lines.push(`${q(role)} = ${arr(m.roles[role])}`);
  }

  for (const id of Object.keys(m.practice).sort()) {
    const cfg = m.practice[id];
    lines.push('', `[practice.${q(id)}]`);
    lines.push(`mode = ${q(cfg.mode)}`);
    if (cfg.reason !== undefined) lines.push(`reason = ${q(cfg.reason)}`);
    if (cfg.tighten.length) lines.push(`tighten = [${[...cfg.tighten].sort((a, b) => a - b).join(', ')}]`);
    if (cfg.enforce.length) {
      const bindings = [...cfg.enforce].sort((a, b) => a.rule - b.rule || a.check.localeCompare(b.check));
      lines.push('enforce = [');
      for (const b of bindings) lines.push(`  { rule = ${b.rule}, check = ${q(b.check)} },`);
      lines.push(']');
    }
  }

  // #406: the phase stop and the optional switch for each selected blueprint.
  for (const id of Object.keys(m.blueprint).sort()) {
    const cfg = m.blueprint[id];
    lines.push('', `[blueprint.${q(id)}]`);
    lines.push(`phase = ${cfg.phase}`);
    lines.push(`optional = ${cfg.optional ? 'true' : 'false'}`);
  }

  const waivers = [...m.waiver].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);
  for (const w of waivers) {
    lines.push('', '[[waiver]]');
    lines.push(`practice = ${q(w.practice)}`);
    lines.push(`rule = ${w.rule}`);
    lines.push(`reason = ${q(w.reason)}`);
    lines.push(`expires = ${q(w.expires)}`);
    lines.push(`approved_by = ${q(w.approved_by)}`);
  }

  return lines.join('\n') + '\n';
}

export function manifestSha256(raw: string): string {
  return sha256Hex(raw);
}
