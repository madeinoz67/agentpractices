// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { findSyncDuplicates } from '../scripts/lib/hygiene';

test('a sync duplicate in a nested directory is an error', () => {
  const root = mkdtempSync(join(tmpdir(), 'hygiene-'));
  try {
    mkdirSync(join(root, 'src', 'nested'), { recursive: true });
    writeFileSync(join(root, 'src', 'practice.md'), '# ok\n');
    writeFileSync(join(root, 'src', 'nested', 'practice 2.md'), '# duplicate\n');
    const issues = findSyncDuplicates(root);
    expect(issues.map((i) => i.code)).toEqual(['E_SYNC_DUP']);
    expect(issues[0].msg).toContain('practice 2.md');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a file whose name merely contains a digit is not flagged', () => {
  const root = mkdtempSync(join(tmpdir(), 'hygiene-'));
  try {
    writeFileSync(join(root, 'bp-0122.md'), 'ok\n');
    writeFileSync(join(root, 'v2.1.md'), 'ok\n');
    expect(findSyncDuplicates(root)).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
