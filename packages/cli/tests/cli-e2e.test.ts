// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

describe('cli shell', () => {
  test('--version prints the version', () => {
    const r = run('--version');
    expect(r.code).toBe(0);
    expect(r.out.trim()).toBe('1.0.1');
  });

  test('-h and --help print usage with the docs link', () => {
    for (const flag of ['-h', '--help']) {
      const r = run(flag);
      expect(r.code).toBe(0);
      expect(r.out).toContain('Usage:');
      expect(r.out).toContain('https://agentpractices.dev/');
    }
  });

  test('no arguments prints usage to stderr and exits 2', () => {
    const r = run();
    expect(r.code).toBe(2);
    expect(r.out).toBe('');
    expect(r.err).toContain('Usage:');
  });

  test('an unknown command suggests the nearest and exits 2', () => {
    const r = run('nope');
    expect(r.code).toBe(2);
    expect(r.err).toContain('Did you mean');
  });

  test('an unknown flag exits 2 with one stderr line', () => {
    const r = run('check', '--bogus');
    expect(r.code).toBe(2);
    expect(r.out).toBe('');
    expect(r.err.trim().split('\n')).toHaveLength(1);
    expect(r.err).toContain('--bogus');
  });
});

const SNAPSHOT_URL = pathToFileURL(join(import.meta.dir, 'fixtures/snapshot/catalog.json')).href;

const runAt = (root: string, ...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args, '--root', root], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

describe('end-to-end', () => {
  test('init, add, sync and check, then repair and relock', () => {
    const root = mkdtempSync(join(tmpdir(), 'ap-e2e-'));
    try {
      writeFileSync(join(root, 'package.json'), '{}');
      writeFileSync(join(root, 'AGENTS.md'), '# agents\n');

      const init = runAt(root, 'init', '--catalog', SNAPSHOT_URL, '--json');
      expect(init.code).toBe(0);
      const initJson = JSON.parse(init.out);
      expect(initJson.command).toBe('init');
      expect(initJson.practices.length).toBeGreaterThan(0);
      expect(initJson.practices.some((p: { id: string }) => p.id === 'BP-0144')).toBe(false);

      const add = runAt(root, 'add', 'BP-0144', '--bind', '2=reviewer', '--json');
      expect(add.code).toBe(0);
      expect(JSON.parse(add.out).newlySelected).toContain('BP-0144');

      const lock = runAt(root, 'lock', '--json');
      expect(lock.code).toBe(0);
      expect(JSON.parse(lock.out).command).toBe('lock');
      const sync = runAt(root, 'sync', '--json');
      expect(sync.code).toBe(0);
      expect(JSON.parse(sync.out).command).toBe('sync');
      const ok = runAt(root, 'check', '--json');
      expect(ok.code).toBe(0);
      expect(JSON.parse(ok.out).command).toBe('check');
      expect(JSON.parse(ok.out).ok).toBe(true);

      const vendored = join(root, '.agentpractices', 'BP-0001@2.0.0.md');
      const original = readFileSync(vendored, 'utf8');
      writeFileSync(vendored, original + '\nchanged\n');
      expect(runAt(root, 'check').code).toBe(3);
      expect(runAt(root, 'sync').code).toBe(0);
      expect(runAt(root, 'check').code).toBe(0);
      expect(readFileSync(vendored, 'utf8')).toBe(original);

      writeFileSync(
        join(root, 'agentpractices.toml'),
        readFileSync(join(root, 'agentpractices.toml'), 'utf8') + '\n# edited\n',
      );
      expect(runAt(root, 'check').code).toBe(2);
      expect(runAt(root, 'lock').code).toBe(0);
      expect(runAt(root, 'check').code).toBe(0);

      writeFileSync(vendored, original + '\nchanged\n');
      expect(runAt(root, 'check', '--frozen').code).toBe(3);
      expect(runAt(root, 'sync', '--frozen').code).toBe(3);
      expect(runAt(root, 'sync').code).toBe(0);

      const quiet = runAt(root, 'check', '--quiet');
      expect(quiet.code).toBe(0);
      expect(quiet.out).toBe('');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 30_000);
});
