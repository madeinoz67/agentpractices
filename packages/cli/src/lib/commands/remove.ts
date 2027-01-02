// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { loadCatalog, type CatalogEntry } from '../catalog';
import { ConfigError, UsageError } from '../errors';
import { readLock } from '../lock';
import { parseManifest, writeManifest, type Manifest } from '../manifest';
import { writeJson, writeLine } from '../output';
import { domainMatches, roleMatches, stageMatches } from '../resolve';
import { createTransport } from '../transport';
import { commitManifestChange } from './commit';

const ID = /^BP-\d{4}$/;

const matchesFilters = (entry: CatalogEntry, m: Manifest): boolean => {
  const domainOk = m.select.domains.length === 0 || m.select.domains.some((f) => domainMatches(entry.domain, f));
  const roleOk = m.select.roles.length === 0 || m.select.roles.some((r) => roleMatches(entry.roles, r));
  const stageOk = m.select.stage.length === 0 || stageMatches(entry.stage, m.select.stage);
  return domainOk && roleOk && stageOk;
};

export async function runRemove(parsed: ParsedArgv): Promise<number> {
  const { globals, flags, positionals } = parsed;
  const ids = [...new Set(positionals)];
  if (!ids.length) throw new UsageError('remove needs one or more BP-NNNN ids');
  for (const id of ids) if (!ID.test(id)) throw new UsageError(`${id} is not BP-NNNN`);
  const reason = flags.get('reason')?.[0];

  const manifestPath = join(globals.root, 'agentpractices.toml');
  if (!existsSync(manifestPath)) throw new ConfigError('no agentpractices.toml; run `agentpractices init` first');
  const originalRaw = readFileSync(manifestPath, 'utf8');
  const current = parseManifest(originalRaw);
  const transport = createTransport(current.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json,
  });
  const catalog = await loadCatalog(current.catalog, transport);
  const existing = await readLock(globals.root);

  const next: Manifest = JSON.parse(JSON.stringify(current)) as Manifest;
  const removed: string[] = [];
  const excluded: string[] = [];
  const waiversRemoved: string[] = [];
  for (const id of ids) {
    const entry = catalog.byId.get(id);
    if (!entry) throw new ConfigError(`${id} is not in the catalogue`);
    if (next.select.exclude.includes(id) || next.practice[id]?.mode === 'off') {
      throw new ConfigError(`${id} is already excluded`);
    }
    const inInclude = next.select.include.includes(id);
    const inBlueprints = next.select.blueprints.includes(id);
    const stillMatches = matchesFilters(entry, next);
    const inLock = !!existing?.practices[id];
    if (!inInclude && !inBlueprints && !stillMatches && !inLock) throw new ConfigError(`${id} is not selected`);
    if (inInclude) {
      next.select.include = next.select.include.filter((x) => x !== id);
    }
    // #406: removing a blueprint also drops its select.blueprints entry and tuning table, so the
    // manifest the command writes stays valid (a blueprint entry there must not be excluded or off).
    if (inBlueprints) {
      next.select.blueprints = next.select.blueprints.filter((x) => x !== id);
      delete next.blueprint[id];
    }
    if (inInclude || inBlueprints) removed.push(id);
    if (stillMatches || (!inInclude && inLock)) {
      if (!reason?.trim()) throw new UsageError(`${id} is still selected by a filter; pass --reason <text>`);
      if (!next.select.exclude.includes(id)) next.select.exclude.push(id);
      next.practice[id] = { mode: 'off', reason, tighten: [], enforce: [] };
      excluded.push(id);
    } else {
      // An explicit-only practice leaves no config behind when the table is just the default.
      const cfg = next.practice[id];
      if (cfg && cfg.mode === 'enforce' && cfg.tighten.length === 0 && cfg.enforce.length === 0 && !cfg.reason) {
        delete next.practice[id];
      }
    }
    const dropped = next.waiver.filter((w) => w.practice === id);
    if (dropped.length) {
      next.waiver = next.waiver.filter((w) => w.practice !== id);
      for (const w of dropped) waiversRemoved.push(`${w.practice} r${w.rule}`);
    }
  }

  const manifestRaw = writeManifest(next);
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
      command: 'remove',
      removed,
      excluded,
      waiversRemoved,
      lock: { added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept },
      dryRun: globals.dryRun,
    });
  } else if (!globals.quiet) {
    writeLine(
      `removed ${removed.join(', ') || 'none'}${excluded.length ? `; excluded ${excluded.join(', ')}` : ''}${waiversRemoved.length ? `; removed ${waiversRemoved.length} waiver(s)` : ''} (${Object.keys(plan.lock.practices).length} practices)`,
    );
  }
  for (const w of result ? result.warnings : plan.warnings) process.stderr.write(`agentpractices: warning: ${w}\n`);
  return 0;
}
