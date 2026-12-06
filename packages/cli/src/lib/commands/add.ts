// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { loadCatalog } from '../catalog';
import { ConfigError, UsageError } from '../errors';
import { parseManifest, writeManifest, type Binding, type Manifest, type Stage } from '../manifest';
import { writeJson, writeLine } from '../output';
import { createTransport } from '../transport';
import { commitManifestChange } from './commit';

const ID = /^BP-\d{4}$/;
const CHECK = /^(reviewer|(ci|lint|hook|test):.+)$/;

function parseBinding(raw: string): Binding {
  const m = /^(\d+)=(.+)$/.exec(raw);
  if (!m) throw new UsageError(`--bind needs <rule>=<check>, got ${raw}`);
  const rule = Number(m[1]);
  if (!Number.isInteger(rule) || rule < 1) throw new UsageError(`--bind rule must be a positive integer, got ${m[1]}`);
  if (!CHECK.test(m[2])) throw new ConfigError(`--bind check must be reviewer or ci|lint|hook|test:<name>, got ${m[2]}`);
  return { rule, check: m[2] };
}

export async function runAdd(parsed: ParsedArgv): Promise<number> {
  const { globals, flags, positionals } = parsed;
  const ids = [...new Set(positionals)];
  const domains = flags.get('domain') ?? [];
  const roles = flags.get('role') ?? [];
  const stages = flags.get('stage') ?? [];
  const mode = flags.get('mode')?.[0];
  const bindings = (flags.get('bind') ?? []).map(parseBinding);

  if (!ids.length && !domains.length && !roles.length && !stages.length) {
    throw new UsageError('add needs one or more BP-NNNN ids or --domain/--role/--stage');
  }
  if ((mode || bindings.length) && !ids.length) {
    throw new UsageError('--mode and --bind need one or more BP-NNNN ids');
  }
  if (mode && !['enforce', 'advise'].includes(mode)) {
    throw new UsageError('--mode must be enforce or advise; use remove to turn a practice off');
  }
  for (const id of ids) if (!ID.test(id)) throw new UsageError(`${id} is not BP-NNNN`);

  const manifestPath = join(globals.root, 'agentpractices.toml');
  if (!existsSync(manifestPath)) throw new ConfigError('no agentpractices.toml; run `agentpractices init` first');
  const originalRaw = readFileSync(manifestPath, 'utf8');
  const current = parseManifest(originalRaw);
  for (const id of ids) {
    if (current.select.exclude.includes(id)) throw new ConfigError(`${id} is excluded; remove it from exclude first`);
    if (current.practice[id]?.mode === 'off') throw new ConfigError(`${id} has mode = "off"; use remove or edit the manifest`);
  }

  if (mode || bindings.length) {
    const transport = createTransport(current.catalog, {
      timeoutMs: globals.timeoutMs,
      quiet: globals.quiet || globals.json,
    });
    const catalog = await loadCatalog(current.catalog, transport);
    for (const id of ids) {
      let entry = catalog.byId.get(id);
      const seen = new Set<string>();
      while (entry?.status === 'deprecated' && entry.superseded_by && !seen.has(entry.id)) {
        seen.add(entry.id);
        entry = catalog.byId.get(entry.superseded_by);
      }
      if (entry && entry.id !== id) {
        throw new ConfigError(`${id} is deprecated; configure its successor ${entry.id} instead`);
      }
    }
  }

  const next: Manifest = JSON.parse(JSON.stringify(current)) as Manifest;
  for (const d of domains) if (!next.select.domains.includes(d)) next.select.domains.push(d);
  for (const r of roles) if (!next.select.roles.includes(r)) next.select.roles.push(r);
  for (const s of stages) if (!next.select.stage.includes(s as Stage)) next.select.stage.push(s as Stage);

  for (const id of ids) {
    if (!next.select.include.includes(id)) next.select.include.push(id);
    if (!mode && !bindings.length && !next.practice[id]) continue;
    const cfg = next.practice[id] ?? { mode: 'enforce' as const, tighten: [], enforce: [] };
    if (mode) cfg.mode = mode as 'enforce' | 'advise';
    for (const b of bindings) {
      if (!cfg.enforce.some((x) => x.rule === b.rule && x.check === b.check)) cfg.enforce.push(b);
    }
    next.practice[id] = cfg;
  }

  const manifestRaw = writeManifest(next);
  const manifestChanged = manifestRaw !== originalRaw;
  const { plan, result } = await commitManifestChange({
    root: globals.root,
    manifest: next,
    manifestRaw,
    dryRun: globals.dryRun,
    quiet: globals.quiet,
    json: globals.json,
    timeoutMs: globals.timeoutMs,
  });

  if (globals.json) {
    writeJson({
      command: 'add',
      added: ids,
      newlySelected: plan.added,
      manifestChanged,
      lock: { added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept },
      dryRun: globals.dryRun,
    });
  } else if (!globals.quiet) {
    const filterBits = [
      ...domains.map((d) => `domain ${d}`),
      ...roles.map((r) => `role ${r}`),
      ...stages.map((s) => `stage ${s}`),
    ];
    const what = [...ids, ...filterBits].join(', ');
    writeLine(`added ${what}; ${plan.added.length} newly selected (${Object.keys(plan.lock.practices).length} practices)`);
  }
  for (const w of result ? result.warnings : plan.warnings) process.stderr.write(`agentpractices: warning: ${w}\n`);
  return 0;
}
