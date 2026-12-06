// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeRepo, manifestFor, updateRepo, type Repo } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');
const LOCK = 'agentpractices.lock.json';
const MANIFEST = 'agentpractices.toml';

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

const lockOf = (repo: Repo) => JSON.parse(readFileSync(join(repo.root, LOCK), 'utf8'));

describe('lock command', () => {
  test('writes the lock and vendored files, and reports JSON', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      const r = run('lock', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = JSON.parse(r.out);
      expect(j.command).toBe('lock');
      expect(j.changed).toBe(true);
      expect(j.added).toEqual(['BP-0001']);
      expect(j.practices).toEqual([{ id: 'BP-0001', version: '1.0.0' }]);
      expect(existsSync(join(repo.root, LOCK))).toBe(true);
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-0001@1.0.0.md'))).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a second lock is a no-op', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const first = readFileSync(join(repo.root, LOCK), 'utf8');
      const r = run('lock', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).changed).toBe(false);
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(first);
    } finally {
      repo.cleanup();
    }
  });

  test('--dry-run writes nothing', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      const r = run('lock', '--root', repo.root, '--dry-run', '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).dryRun).toBe(true);
      expect(existsSync(join(repo.root, LOCK))).toBe(false);
      expect(existsSync(join(repo.root, '.agentpractices'))).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('--locked passes when current and fails 2 after a manifest edit', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const ok = run('lock', '--locked', '--root', repo.root, '--json');
      expect(ok.code).toBe(0);
      expect(JSON.parse(ok.out).changed).toBe(false);
      const before = readFileSync(join(repo.root, LOCK), 'utf8');
      writeFileSync(join(repo.root, 'agentpractices.toml'), readFileSync(join(repo.root, 'agentpractices.toml'), 'utf8') + '\n# edited\n');
      const stale = run('lock', '--locked', '--root', repo.root);
      expect(stale.code).toBe(2);
      expect(stale.err).toContain('out of date');
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(before);
    } finally {
      repo.cleanup();
    }
  });

  test('--upgrade moves patch and minor', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.2.0' }, { id: 'BP-0002', version: '1.0.1' }]);
      const r = run('lock', '--upgrade', '--root', next.root, '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).upgraded.sort()).toEqual(['BP-0001', 'BP-0002']);
      expect(lockOf(next).practices['BP-0001'].version).toBe('1.2.0');
      expect(lockOf(next).practices['BP-0002'].version).toBe('1.0.1');
    } finally {
      repo.cleanup();
    }
  });

  test('--upgrade-practice moves only the named practice', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.2.0' }, { id: 'BP-0002', version: '1.0.1' }]);
      const r = run('lock', '--upgrade-practice', 'BP-0001', '--root', next.root, '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).upgraded).toEqual(['BP-0001']);
      expect(lockOf(next).practices['BP-0001'].version).toBe('1.2.0');
      expect(lockOf(next).practices['BP-0002'].version).toBe('1.0.0');
    } finally {
      repo.cleanup();
    }
  });

  test('a major move needs --allow major, which removes tighten, enforce and waivers', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[practice."BP-0001"]\nmode = "enforce"\ntighten = [2]\nenforce = [{ rule = 2, check = "reviewer" }]\n[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n',
      );
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '2.0.0' }]);
      const no = run('lock', '--upgrade', '--root', next.root);
      expect(no.code).toBe(2);
      expect(no.err).toContain('major');

      const yes = run('lock', '--upgrade', '--allow', 'major', '--root', next.root, '--json');
      expect(yes.code).toBe(0);
      expect(JSON.parse(yes.out).upgraded).toEqual(['BP-0001']);
      expect(yes.err).toContain('major upgrade');
      expect(lockOf(next).practices['BP-0001'].version).toBe('2.0.0');
      expect(lockOf(next).practices['BP-0001'].tighten).toEqual([]);
      expect(lockOf(next).practices['BP-0001'].enforce).toEqual([]);
      const manifest = readFileSync(join(next.root, 'agentpractices.toml'), 'utf8');
      expect(manifest).not.toContain('tighten');
      expect(manifest).not.toContain('enforce = [');
      expect(manifest).not.toContain('[[waiver]]');
    } finally {
      repo.cleanup();
    }
  });

  test('a hash mismatch exits 3 and writes nothing', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      const md = join(repo.root, 'md', 'BP-0001@1.0.0.md');
      writeFileSync(md, readFileSync(md, 'utf8') + '\nchanged\n');
      const r = run('lock', '--root', repo.root);
      expect(r.code).toBe(3);
      expect(existsSync(join(repo.root, LOCK))).toBe(false);
      expect(existsSync(join(repo.root, '.agentpractices'))).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('usage errors for incompatible flags', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      expect(run('lock', '--locked', '--upgrade', '--root', repo.root).code).toBe(2);
      expect(run('lock', '--allow', 'patch', '--root', repo.root).code).toBe(2);
      expect(run('lock', '--upgrade-practice', 'BP-12', '--root', repo.root).code).toBe(2);
    } finally {
      repo.cleanup();
    }
  });

  test('--upgrade obeys the [update] policy', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      manifestFor(repo, 'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[update]\nminor = "manual"\n');
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const minor = updateRepo(repo, [{ id: 'BP-0001', version: '1.1.0' }]);
      const skipped = run('lock', '--upgrade', '--root', minor.root, '--json');
      expect(skipped.code).toBe(0);
      expect(skipped.err).toContain('skipped');
      expect(JSON.parse(skipped.out).upgraded).toEqual([]);
      expect(lockOf(minor).practices['BP-0001'].version).toBe('1.0.0');

      manifestFor(minor, 'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[update]\nmajor = "auto"\n');
      expect(run('lock', '--root', minor.root).code).toBe(0);
      const major = updateRepo(minor, [{ id: 'BP-0001', version: '2.0.0' }]);
      const applied = run('lock', '--upgrade', '--root', major.root, '--json');
      expect(applied.code).toBe(0);
      expect(JSON.parse(applied.out).upgraded).toEqual(['BP-0001']);
      expect(lockOf(major).practices['BP-0001'].version).toBe('2.0.0');
    } finally {
      repo.cleanup();
    }
  });

  test('a truncated lock is rebuilt with a warning', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      expect(run('lock', '--root', repo.root).code).toBe(0);
      writeFileSync(join(repo.root, LOCK), '{');
      const r = run('lock', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(r.err).toContain('unreadable');
      expect(JSON.parse(r.out).changed).toBe(true);
      expect(run('check', '--root', repo.root).code).toBe(0);
    } finally {
      repo.cleanup();
    }
  });

  test('a failed major upgrade restores the manifest', () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[practice."BP-0001"]\ntighten = [2]\n[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n',
      );
      expect(run('lock', '--root', repo.root).code).toBe(0);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '2.0.0' }]);
      mkdirSync(join(next.root, '.agentpractices', 'BP-0001@2.0.0.md'), { recursive: true });
      const r = run('lock', '--upgrade', '--allow', 'major', '--root', next.root);
      expect(r.code).toBe(1);
      expect(readFileSync(join(next.root, MANIFEST), 'utf8')).toBe(before);
      expect(lockOf(next).practices['BP-0001'].version).toBe('1.0.0');
    } finally {
      repo.cleanup();
    }
  });
});
