// author: Stephen Eaton
// Detect practices whose content changed without a version bump, by comparing against the published catalog.
import { createHash } from 'node:crypto';
import type { Practice } from './practices';
import type { Issue } from './taxonomy';
import { contentHash } from '../../packages/cli/src/lib/hash';

/**
 * The one implementation lives in the CLI package, where the lock verifier uses it too.
 * Fields that define what a practice says are hashed; version and dates are excluded.
 */
export { contentHash };

/** One hash for the whole corpus: every practice's id, version and content hash, sorted. */
export function corpusIdentity(ps: Practice[]): string {
  const lines = ps.map((p) => `${p.id}@${p.version}@${contentHash(p)}`).sort();
  return 'sha256:' + createHash('sha256').update(lines.join('\n')).digest('hex');
}

export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

export interface PublishedEntry { id: string; version: string; content_hash?: string }

/** Compare local practices with the published catalog entries. */
export function guardVersions(local: Practice[], published: PublishedEntry[]): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(local.map((p) => [p.id, p]));
  for (const pub of published) {
    const p = byId.get(pub.id);
    const err = (code: string, msg: string) => issues.push({ level: 'error', code, msg: `${pub.id}: ${msg}` });
    if (!p) { err('E_PRACTICE_REMOVED', `published at ${pub.version} but missing locally; deprecate with superseded_by instead of deleting`); continue; }
    const cmp = compareSemver(p.version, pub.version);
    if (cmp < 0) { err('E_VERSION_BACKWARD', `version ${p.version} is lower than published ${pub.version}`); continue; }
    if (pub.content_hash && cmp === 0 && contentHash(p) !== pub.content_hash)
      err('E_VERSION_NOT_BUMPED', `content changed since published ${pub.version}; bump version (patch: wording, links, sources; minor: added or relaxed rules; major: changed or removed rules)`);
  }
  return issues;
}
