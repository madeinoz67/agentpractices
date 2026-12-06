// author: Stephen Eaton
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../catalog';
import { writeAtomic } from '../fs';
import { applyLock, planLock, readLock, type LockApplyResult, type LockPlan } from '../lock';
import type { Manifest } from '../manifest';
import { resolveSelection } from '../resolve';
import { createTransport } from '../transport';

export interface CommitOptions {
  root: string;
  manifest: Manifest;
  manifestRaw: string;
  dryRun: boolean;
  quiet: boolean;
  json: boolean;
  timeoutMs: number;
  today?: string;
}

export interface CommitResult {
  plan: LockPlan;
  result: LockApplyResult | null;
}

/** Plan the whole change, then write the manifest and lock; restore the manifest if the lock write fails. */
export async function commitManifestChange(opts: CommitOptions): Promise<CommitResult> {
  const transport = createTransport(opts.manifest.catalog, {
    timeoutMs: opts.timeoutMs,
    quiet: opts.quiet || opts.json,
  });
  const catalog = await loadCatalog(opts.manifest.catalog, transport);
  const resolution = resolveSelection(opts.manifest, catalog);
  const existing = await readLock(opts.root);
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const plan = await planLock({
    root: opts.root,
    manifest: opts.manifest,
    manifestRaw: opts.manifestRaw,
    catalog,
    resolution,
    existing,
    transport,
    upgrade: false,
    allowMajor: false,
    today,
  });
  if (opts.dryRun) return { plan, result: null };

  const manifestPath = join(opts.root, 'agentpractices.toml');
  const original = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8') : '';
  const rawToWrite = plan.manifestChanged ? plan.manifestRaw : opts.manifestRaw;
  writeAtomic(manifestPath, rawToWrite);
  try {
    const result = await applyLock(plan, opts.root);
    return { plan, result };
  } catch (e) {
    if (original) writeAtomic(manifestPath, original);
    throw e;
  }
}
