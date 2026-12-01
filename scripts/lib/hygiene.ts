// author: Stephen Eaton
// Repository hygiene checks that are not about a single file's contents.
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Issue } from './taxonomy';

// Directories that are generated, installed or not part of the published tree.
const SKIP = new Set(['.git', 'node_modules', 'dist', '.astro', '.cache', '.superpowers']);

// iCloud and similar sync services duplicate a conflicted file as "<name> 2.<ext>".
// Such a file is never wanted in the repository: it repeats content, and a practice
// duplicate fails E_DUPID only after it has been staged.
const SYNC_DUPLICATE = / 2\.[^/]*$/;

export function findSyncDuplicates(root: string): Issue[] {
  const issues: Issue[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(entry.name)) continue;
      const path = join(dir, entry.name);
      if (SYNC_DUPLICATE.test(entry.name)) {
        issues.push({
          level: 'error',
          code: 'E_SYNC_DUP',
          msg: `${relative(root, path)} looks like a sync duplicate; delete it`,
        });
        continue;
      }
      if (entry.isDirectory()) walk(path);
    }
  };
  walk(root);
  return issues;
}
