// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

describe('cli shell', () => {
  test('--version prints the version', () => {
    const r = run('--version');
    expect(r.code).toBe(0);
    expect(r.out.trim()).toBe('1.0.0');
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
