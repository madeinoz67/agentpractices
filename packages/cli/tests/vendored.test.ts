// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IntegrityError, IoError } from '../src/lib/errors';
import type { Lock } from '../src/lib/lock';
import { listVendored, readVendored, vendoredPath, writeVendored } from '../src/lib/vendored';

test('vendoredPath builds the one allowed shape and refuses traversal', () => {
  expect(vendoredPath('BP-0042', '1.2.0')).toBe('.agentpractices/BP-0042@1.2.0.md');
  expect(() => vendoredPath('BP-0042', '../../etc/passwd')).toThrow(IntegrityError);
  expect(() => vendoredPath('../../x', '1.0.0')).toThrow(IntegrityError);
  expect(() => vendoredPath('BP-42', '1.0.0')).toThrow(IntegrityError);
});

test('writeVendored writes the pinned path', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ap-vend-'));
  try {
    await writeVendored(root, 'BP-0001', '1.0.0', 'raw');
    expect(readFileSync(join(root, '.agentpractices', 'BP-0001@1.0.0.md'), 'utf8')).toBe('raw');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a failed vendored write leaves no temp file', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ap-vend-'));
  try {
    mkdirSync(join(root, '.agentpractices', 'BP-0001@1.0.0.md'), { recursive: true });
    await expect(writeVendored(root, 'BP-0001', '1.0.0', 'x')).rejects.toThrow(IoError);
    expect(readdirSync(join(root, '.agentpractices')).some((name) => name.endsWith('.tmp'))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a symlinked .agentpractices directory is refused', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ap-vend-'));
  const outside = mkdtempSync(join(tmpdir(), 'ap-vend-out-'));
  try {
    symlinkSync(outside, join(root, '.agentpractices'));
    await expect(writeVendored(root, 'BP-0001', '1.0.0', 'x')).rejects.toThrow(IntegrityError);
    expect(() => listVendored(root)).toThrow(IntegrityError);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('a symlinked vendored file is refused', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ap-vend-'));
  try {
    mkdirSync(join(root, '.agentpractices'));
    const target = join(root, 'target.md');
    writeFileSync(target, 'x');
    symlinkSync(target, join(root, '.agentpractices', 'BP-0001@1.0.0.md'));
    const lock = {
      practices: {
        'BP-0001': {
          version: '1.0.0',
          vendored: '.agentpractices/BP-0001@1.0.0.md',
          file_sha256: '0'.repeat(64),
          content_hash: 'sha256:' + '0'.repeat(64),
          rules: [],
        },
      },
    } as unknown as Lock;
    await expect(readVendored(root, lock, 'BP-0001')).rejects.toThrow(IntegrityError);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
