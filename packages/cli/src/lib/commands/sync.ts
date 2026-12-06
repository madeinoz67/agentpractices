// author: Stephen Eaton
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { ParsedArgv } from '../args';
import { ConfigError, IntegrityError } from '../errors';
import { readLock, type Lock } from '../lock';
import { manifestSha256 } from '../manifest';
import { writeJson, writeLine } from '../output';
import { createTransport, type Transport } from '../transport';
import { listVendored, readVendored, verifyVendoredBytes, vendoredPath, writeVendored } from '../vendored';

export interface SyncPlan {
  fetched: { id: string; version: string; raw: string }[];
  deleted: string[];
  kept: string[];
  verified: string[];
  warnings: string[];
}

export interface SyncResult {
  fetched: string[];
  deleted: string[];
  kept: string[];
  verified: string[];
  warnings: string[];
}

export interface PlanSyncOptions {
  root: string;
  lock: Lock;
  transport: Transport | null;
  frozen: boolean;
}

export async function planSync(opts: PlanSyncOptions): Promise<SyncPlan> {
  const fetched: SyncPlan['fetched'] = [];
  const kept: string[] = [];
  const verified: string[] = [];

  for (const id of Object.keys(opts.lock.practices).sort()) {
    const p = opts.lock.practices[id];
    if (p.vendored !== vendoredPath(id, p.version)) {
      throw new IntegrityError(`${id}: lock says vendored ${p.vendored}, expected ${vendoredPath(id, p.version)}`);
    }
    try {
      await readVendored(opts.root, opts.lock, id);
      kept.push(id);
      verified.push(id);
      continue;
    } catch (e) {
      if (opts.frozen) throw e;
    }
    if (!opts.transport) throw new IntegrityError(`${id}: no transport for a repair`);
    const raw = await opts.transport.get(p.md_url);
    verifyVendoredBytes(id, p, raw);
    fetched.push({ id, version: p.version, raw });
    verified.push(id);
  }

  const referenced = new Set(Object.values(opts.lock.practices).map((p) => p.vendored.split('/').pop()!));
  const deleted = listVendored(opts.root)
    .filter((name) => !referenced.has(name))
    .map((name) => `.agentpractices/${name}`);

  return { fetched, deleted, kept, verified, warnings: [] };
}

export async function applySync(plan: SyncPlan, root: string): Promise<SyncResult> {
  for (const f of plan.fetched) await writeVendored(root, f.id, f.version, f.raw);
  for (const p of plan.deleted) rmSync(join(root, p), { force: true });
  return {
    fetched: plan.fetched.map((f) => f.id),
    deleted: plan.deleted,
    kept: plan.kept,
    verified: plan.verified,
    warnings: plan.warnings,
  };
}

export async function runSync(parsed: ParsedArgv): Promise<number> {
  const { globals, flags } = parsed;
  const frozen = (flags.get('frozen') ?? []).includes('true');
  const lock = await readLock(globals.root);
  if (!lock) throw new ConfigError('no agentpractices.lock.json; run `agentpractices lock` first');

  const warnings: string[] = [];
  const manifestPath = join(globals.root, 'agentpractices.toml');
  if (existsSync(manifestPath)) {
    const raw = readFileSync(manifestPath, 'utf8');
    if (manifestSha256(raw) !== lock.manifest_sha256) {
      warnings.push('agentpractices.toml changed since the lock; run `agentpractices lock`');
    }
  } else {
    warnings.push('agentpractices.toml is missing; syncing the lock as-is');
  }

  const transport = frozen
    ? null
    : createTransport(lock.catalog.url, { timeoutMs: globals.timeoutMs, quiet: globals.quiet || globals.json });
  const plan = await planSync({ root: globals.root, lock, transport, frozen });
  plan.warnings.unshift(...warnings);
  const result = globals.dryRun
    ? {
        fetched: plan.fetched.map((f) => f.id),
        deleted: plan.deleted,
        kept: plan.kept,
        verified: plan.verified,
        warnings: plan.warnings,
      }
    : await applySync(plan, globals.root);

  for (const w of result.warnings) process.stderr.write(`agentpractices: warning: ${w}\n`);
  if (globals.json) {
    writeJson({
      command: 'sync',
      fetched: result.fetched,
      deleted: result.deleted,
      kept: result.kept,
      verified: result.verified,
      dryRun: globals.dryRun,
    });
  } else if (!globals.quiet) {
    if (result.fetched.length || result.deleted.length) {
      writeLine(
        `synced: ${result.fetched.length} fetched, ${result.deleted.length} deleted, ${result.kept.length} already correct`,
      );
    } else {
      writeLine(`synced: ${result.kept.length} already correct`);
    }
  }
  return 0;
}
