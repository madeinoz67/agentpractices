// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { loadCatalog } from '../catalog';
import { CliError, ConfigError, UsageError } from '../errors';
import { locksEqual, planLock, readLock, serializeLock, type Lock } from '../lock';
import { manifestSha256, parseManifest, validateManifest, type Manifest } from '../manifest';
import { writeJson, writeLine } from '../output';
import { resolveSelection } from '../resolve';
import { semverLevel } from '../semver';
import { createTransport, type Transport } from '../transport';
import { readVendored } from '../vendored';

export interface CheckProblem {
  code: string;
  severity: 'config' | 'stale' | 'integrity' | 'info';
  message: string;
}

export interface CheckResult {
  ok: boolean;
  exitCode: 0 | 1 | 2 | 3;
  problems: CheckProblem[];
  frozen: boolean;
}

export interface CheckOptions {
  root: string;
  frozen: boolean;
  timeoutMs?: number;
  today?: string;
  transport?: Transport | null;
}

export async function check(opts: CheckOptions): Promise<CheckResult> {
  const problems: CheckProblem[] = [];
  const add = (severity: CheckProblem['severity'], code: string, message: string) =>
    problems.push({ code, severity, message });
  const root = opts.root;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const manifestPath = join(root, 'agentpractices.toml');
  const lockPath = join(root, 'agentpractices.lock.json');

  let manifest: Manifest | null = null;
  let manifestRaw = '';
  if (!existsSync(manifestPath)) {
    add('config', 'E_NO_MANIFEST', 'no agentpractices.toml; run `agentpractices init`');
  } else {
    try {
      manifestRaw = readFileSync(manifestPath, 'utf8');
      manifest = parseManifest(manifestRaw);
      validateManifest(manifest, { today });
    } catch (e) {
      if (e instanceof CliError) add('config', 'E_MANIFEST', e.message);
      else throw e;
    }
  }

  let lock: Lock | null = null;
  if (!existsSync(lockPath)) {
    add('stale', 'E_NO_LOCK', 'no agentpractices.lock.json; run `agentpractices lock`');
  } else {
    try {
      lock = await readLock(root);
    } catch (e) {
      if (e instanceof CliError) add(e.exitCode === 3 ? 'integrity' : 'config', 'E_LOCK', e.message);
      else throw e;
    }
  }

  if (manifest && lock) {
    if (manifestSha256(manifestRaw) !== lock.manifest_sha256) {
      add('stale', 'E_STALE_MANIFEST', 'agentpractices.toml changed since the lock; run `agentpractices lock`');
    }
    if (readFileSync(lockPath, 'utf8') !== serializeLock(lock)) {
      add('integrity', 'E_LOCK_FORMAT', 'agentpractices.lock.json is not in canonical form; run `agentpractices lock`');
    }
    for (const id of Object.keys(lock.practices).sort()) {
      try {
        await readVendored(root, lock, id);
      } catch (e) {
        if (e instanceof CliError) add(e.exitCode === 3 ? 'integrity' : 'config', 'E_VENDORED', e.message);
        else throw e;
      }
    }
    const bindingSeen = new Set<string>();
    const addBinding = (message: string) => {
      if (bindingSeen.has(message)) return;
      bindingSeen.add(message);
      add('config', 'E_BINDING', message);
    };
    // The manifest is the project's intent; the lock is its last resolved copy. Both must name real rules.
    for (const [id, cfg] of Object.entries(manifest.practice)) {
      const p = lock.practices[id];
      if (!p) continue;
      for (const n of cfg.tighten) {
        const rule = p.rules.find((r) => r.n === n);
        if (!rule) addBinding(`${id}: tighten names missing rule ${n}`);
        else if (rule.keyword !== 'SHOULD') addBinding(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
      }
      for (const b of cfg.enforce) {
        if (!p.rules.some((r) => r.n === b.rule)) addBinding(`${id}: binding names missing rule ${b.rule}`);
      }
    }
    for (const [id, p] of Object.entries(lock.practices)) {
      for (const n of p.tighten) {
        const rule = p.rules.find((r) => r.n === n);
        if (!rule) addBinding(`${id}: tighten names missing rule ${n}`);
        else if (rule.keyword !== 'SHOULD') addBinding(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
      }
      for (const b of p.enforce) {
        if (!p.rules.some((r) => r.n === b.rule)) addBinding(`${id}: binding names missing rule ${b.rule}`);
      }
    }
    for (const w of manifest.waiver) {
      const p = lock.practices[w.practice];
      if (!p) {
        add('config', 'E_WAIVER', `waiver names ${w.practice}, which is not in the lock`);
        continue;
      }
      const rule = p.rules.find((r) => r.n === w.rule);
      if (!rule) add('config', 'E_WAIVER', `waiver for ${w.practice} names missing rule ${w.rule}`);
      else if (rule.keyword !== 'MUST') add('config', 'E_WAIVER', `waiver for ${w.practice} rule ${w.rule} is ${rule.keyword}, not MUST`);
    }
    // Offline: the lock's effective config and waivers must match the manifest.
    const bindingKey = (b: { rule: number; check: string }) => `${b.rule}:${b.check}`;
    for (const [id, p] of Object.entries(lock.practices)) {
      const cfg = manifest.practice[id];
      if (cfg?.mode === 'off') {
        add('stale', 'E_LOCK_CONFIG', `${id}: mode = "off" in the manifest but present in the lock; run \`agentpractices lock\``);
        continue;
      }
      const mode = cfg?.mode ?? 'enforce';
      const tighten = [...(cfg?.tighten ?? [])].sort((a, b) => a - b);
      const enforce = cfg?.enforce ?? [];
      const lockTighten = [...p.tighten].sort((a, b) => a - b);
      const lockEnforce = [...p.enforce];
      if (
        p.mode !== mode ||
        JSON.stringify(lockTighten) !== JSON.stringify(tighten) ||
        JSON.stringify(lockEnforce.map(bindingKey).sort()) !== JSON.stringify(enforce.map(bindingKey).sort())
      ) {
        add('stale', 'E_LOCK_CONFIG', `${id}: lock config differs from the manifest; run \`agentpractices lock\``);
      }
    }
    const sortedWaivers = (ws: { practice: string; rule: number }[]) =>
      [...ws].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);
    if (JSON.stringify(sortedWaivers(lock.waivers)) !== JSON.stringify(sortedWaivers(manifest.waiver))) {
      add('stale', 'E_LOCK_WAIVER', 'lock waivers differ from the manifest; run `agentpractices lock`');
    }
    for (const [id, p] of Object.entries(lock.practices)) {
      if (p.review_by < today) add('info', 'W_REVIEW', `${id}: review_by ${p.review_by} has passed; a catalogue problem`);
    }
  }

  if (!opts.frozen && manifest && lock) {
    try {
      const transport =
        opts.transport === undefined
          ? createTransport(manifest.catalog, { timeoutMs: opts.timeoutMs ?? 30_000, quiet: true })
          : opts.transport;
      if (!transport) throw new ConfigError('no transport for an online check');
      const catalog = await loadCatalog(manifest.catalog, transport);
      let resolution;
      try {
        resolution = resolveSelection(manifest, catalog);
      } catch (e) {
        if (e instanceof CliError) {
          add('config', 'E_SELECT', e.message);
          resolution = null;
        } else throw e;
      }
      if (resolution) {
        const locked = new Set(Object.keys(lock.practices));
        // Online: the lock must equal what the manifest and catalogue produce. With blueprint
        // member expansion (#406) the produced set is not the bare selection, so the plan runs
        // first and membership is compared against the planned lock.
        let expectedKeys: Set<string> | null = null;
        try {
          const expected = await planLock({
            root,
            manifest,
            manifestRaw,
            catalog,
            resolution,
            existing: lock,
            transport,
            upgrade: false,
            allowMajor: false,
            today,
          });
          expectedKeys = new Set(Object.keys(expected.lock.practices));
          if (!locksEqual(expected.lock, lock, { ignoreCatalogMetadata: true })) {
            add('stale', 'E_LOCK_DRIFT', 'the lock differs from what the manifest and catalogue produce; run `agentpractices lock`');
          }
        } catch (e) {
          if (e instanceof CliError) add(e.exitCode === 3 ? 'integrity' : 'config', 'E_LOCK_DRIFT', e.message);
          else throw e;
        }
        const selected = expectedKeys ?? new Set(resolution.practices.map((p) => p.entry.id));
        for (const id of selected) {
          if (!locked.has(id)) add('stale', 'E_SELECT', `${id} now matches the manifest but is not in the lock`);
        }
        for (const id of locked) {
          if (!selected.has(id)) add('stale', 'E_SELECT', `${id} is in the lock but no longer matches the manifest`);
        }
        for (const id of locked) {
          const entry = catalog.byId.get(id);
          if (!entry) {
            add('integrity', 'E_CATALOG', `${id} is locked but missing from the catalogue`);
            continue;
          }
          const level = semverLevel(lock.practices[id].version, entry.version);
          if (level === 'older') {
            add(
              'integrity',
              'E_ROLLBACK',
              `${id}: catalogue version ${entry.version} is older than the locked ${lock.practices[id].version}`,
            );
            continue;
          }
          if (level === 'none') {
            if (entry.content_hash !== lock.practices[id].content_hash) {
              add('integrity', 'E_HASH', `${id}@${entry.version}: catalogue content hash changed under an unchanged version`);
            }
            continue;
          }
          const policy = manifest.update[level];
          if (policy === 'auto') {
            add('stale', 'E_UPDATE', `${id}: ${level} update ${lock.practices[id].version} -> ${entry.version} with policy auto`);
          } else {
            add('info', 'I_UPDATE', `${id}: ${level} update ${entry.version} available; policy ${policy}`);
          }
          add(
            'info',
            'W_UNAUTHENTICATED',
            `${id}@${lock.practices[id].version} is behind the catalogue (${entry.version}); its bytes cannot be authenticated against the current catalogue`,
          );
        }
      }
    } catch (e) {
      if (e instanceof CliError) add('config', 'E_NETWORK', e.message);
      else throw e;
    }
  }

  const has = (severity: CheckProblem['severity']) => problems.some((p) => p.severity === severity);
  const exitCode: 0 | 1 | 2 | 3 = has('integrity') ? 3 : has('config') ? 1 : has('stale') ? 2 : 0;
  const order = { integrity: 0, config: 1, stale: 2, info: 3 };
  problems.sort((a, b) => order[a.severity] - order[b.severity] || a.code.localeCompare(b.code) || a.message.localeCompare(b.message));
  return { ok: exitCode === 0, exitCode, problems, frozen: opts.frozen };
}

export async function runCheck(parsed: ParsedArgv): Promise<number> {
  const { globals, flags } = parsed;
  const frozen = (flags.get('frozen') ?? []).includes('true');
  const locked = (flags.get('locked') ?? []).includes('true');
  if (frozen && locked) throw new UsageError('--locked and --frozen are mutually exclusive');

  const result = await check({ root: globals.root, frozen, timeoutMs: globals.timeoutMs });
  if (globals.json) {
    writeJson({
      command: 'check',
      ok: result.ok,
      exitCode: result.exitCode,
      problems: result.problems,
      frozen: result.frozen,
    });
  } else {
    for (const p of result.problems) {
      if (p.severity === 'info' && globals.quiet) continue;
      writeLine(`${p.severity.toUpperCase()} ${p.code} ${p.message}`);
    }
    if (!globals.quiet) {
      if (result.ok) writeLine(`ok: lock is in sync${result.frozen ? ' (frozen)' : ''}`);
      else writeLine(`check failed: ${result.problems.filter((p) => p.severity !== 'info').length} problem(s)`);
    }
  }
  return result.exitCode;
}
