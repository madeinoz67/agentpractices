// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { loadCatalog } from '../catalog';
import { ConfigError, StaleError, UsageError } from '../errors';
import { writeAtomic } from '../fs';
import { applyLock, locksEqual, planLock, readLock, type Lock, type LockPlan } from '../lock';
import { parseManifest, validateManifest } from '../manifest';
import { writeJson, writeLine } from '../output';
import { resolveSelection } from '../resolve';
import { createTransport } from '../transport';

const ID = /^BP-\d{4}$/;

function report(parsed: ParsedArgv, plan: LockPlan, dryRun: boolean, locked: boolean, warnings: string[]): void {
  const { globals } = parsed;
  for (const warning of warnings) process.stderr.write(`agentpractices: warning: ${warning}\n`);
  const practices = Object.entries(plan.lock.practices).map(([id, p]) => ({ id, version: p.version }));
  if (globals.json) {
    writeJson({
      command: 'lock',
      changed: locked ? false : plan.changed,
      added: plan.added,
      removed: plan.removed,
      upgraded: plan.upgraded,
      kept: plan.kept,
      practices,
      dryRun,
    });
    return;
  }
  if (globals.quiet) return;
  if (locked) writeLine(`lock is up to date (${practices.length} practices)`);
  else if (!plan.changed) writeLine(`lock is unchanged (${practices.length} practices)`);
  else {
    writeLine(
      `lock ${dryRun ? 'would change' : 'changed'}: ${plan.added.length} added, ${plan.removed.length} removed, ${plan.upgraded.length} upgraded, ${plan.kept.length} kept (${practices.length} practices)`,
    );
  }
}

export async function runLock(parsed: ParsedArgv): Promise<number> {
  const { globals, flags } = parsed;
  const bool = (name: string) => (flags.get(name) ?? []).includes('true');
  const one = (name: string) => flags.get(name)?.[0];
  const upgradeFlag = bool('upgrade');
  const upgradePractice = one('upgrade-practice');
  const allow = one('allow');
  const locked = bool('locked');

  if (locked && (upgradeFlag || upgradePractice !== undefined || allow !== undefined)) {
    throw new UsageError('--locked cannot be combined with --upgrade, --upgrade-practice or --allow');
  }
  if (allow !== undefined && allow !== 'major') throw new UsageError('--allow only accepts "major"');
  if (allow !== undefined && !upgradeFlag && upgradePractice === undefined) {
    throw new UsageError('--allow major needs --upgrade or --upgrade-practice');
  }
  if (upgradePractice !== undefined && !ID.test(upgradePractice)) {
    throw new UsageError(`--upgrade-practice needs BP-NNNN, got ${upgradePractice}`);
  }
  const upgrade = upgradeFlag || upgradePractice !== undefined;
  const allowMajor = allow === 'major';

  const manifestPath = join(globals.root, 'agentpractices.toml');
  if (!existsSync(manifestPath)) throw new ConfigError('no agentpractices.toml; run `agentpractices init` first');
  const manifestRaw = readFileSync(manifestPath, 'utf8');
  const manifest = parseManifest(manifestRaw);
  const today = new Date().toISOString().slice(0, 10);
  validateManifest(manifest, { today });

  const preWarnings: string[] = [];
  let existing: Lock | null = null;
  try {
    existing = await readLock(globals.root);
  } catch (e) {
    if (e instanceof ConfigError) {
      preWarnings.push(`existing lock is unreadable; rebuilding it from the manifest: ${e.message}`);
    } else {
      throw e;
    }
  }
  const transport = createTransport(manifest.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json,
  });
  const catalog = await loadCatalog(manifest.catalog, transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root: globals.root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing,
    transport,
    upgrade,
    upgradePractice,
    allowMajor,
    today,
  });

  if (locked) {
    if (!existing) throw new StaleError('no readable agentpractices.lock.json; run `agentpractices lock`');
    if (!locksEqual(plan.lock, existing, { ignoreCatalogMetadata: true })) {
      throw new StaleError('agentpractices.lock.json is out of date; run `agentpractices lock`');
    }
    report(parsed, plan, false, true, [...preWarnings, ...plan.warnings]);
    return 0;
  }

  let warnings = [...preWarnings, ...plan.warnings];
  if (!globals.dryRun) {
    const original = manifestRaw;
    if (plan.manifestChanged) writeAtomic(manifestPath, plan.manifestRaw);
    try {
      const result = await applyLock(plan, globals.root);
      warnings = [...preWarnings, ...result.warnings];
    } catch (e) {
      if (plan.manifestChanged) writeAtomic(manifestPath, original);
      throw e;
    }
  }
  report(parsed, plan, globals.dryRun, false, warnings);
  return 0;
}
