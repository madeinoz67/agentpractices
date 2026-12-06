// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest } from '../src/lib/manifest';
import { lockRepo, makeRepo, manifestFor, type Repo } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');
const MANIFEST = 'agentpractices.toml';
const LOCK = 'agentpractices.lock.json';

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};
const jsonOf = (r: ReturnType<typeof run>) => (r.out ? JSON.parse(r.out) : null);
const manifestOf = (repo: Repo) => parseManifest(readFileSync(join(repo.root, MANIFEST), 'utf8'));
const lockOf = (repo: Repo) => JSON.parse(readFileSync(join(repo.root, LOCK), 'utf8'));

describe('add', () => {
  test('adds an explicit practice, relocks and vendors it', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('add', 'BP-0002', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = jsonOf(r);
      expect(j.command).toBe('add');
      expect(j.added).toEqual(['BP-0002']);
      expect(j.newlySelected).toEqual(['BP-0002']);
      expect(manifestOf(repo).select.include).toEqual(['BP-0001', 'BP-0002']);
      expect(manifestOf(repo).practice['BP-0002']).toBeUndefined();
      expect(lockOf(repo).practices['BP-0002'].version).toBe('1.0.0');
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-0002@1.0.0.md'))).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('sets mode and bindings', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('add', 'BP-0002', '--mode', 'advise', '--bind', '2=lint:cli', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const manifest = manifestOf(repo);
      expect(manifest.practice['BP-0002'].mode).toBe('advise');
      expect(manifest.practice['BP-0002'].enforce).toEqual([{ rule: 2, check: 'lint:cli' }]);
      expect(lockOf(repo).practices['BP-0002'].mode).toBe('advise');
      expect(lockOf(repo).practices['BP-0002'].enforce).toEqual([{ rule: 2, check: 'lint:cli' }]);
    } finally {
      repo.cleanup();
    }
  });

  test('a missing rule, a bad check, or an unknown id leaves every file unchanged', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const lockBefore = readFileSync(join(repo.root, LOCK), 'utf8');
      expect(run('add', 'BP-0002', '--bind', '99=reviewer', '--root', repo.root).code).toBe(1);
      expect(run('add', 'BP-0002', '--bind', '1=pr', '--root', repo.root).code).toBe(1);
      expect(run('add', 'BP-9999', '--root', repo.root).code).toBe(1);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(lockBefore);
    } finally {
      repo.cleanup();
    }
  });

  test('an excluded id is a config conflict', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\nexclude = ["BP-0002"]\n[practice."BP-0002"]\nmode = "off"\nreason = "x"\n',
      );
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      expect(run('add', 'BP-0002', '--root', repo.root).code).toBe(1);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
    } finally {
      repo.cleanup();
    }
  });

  test('a deprecated id follows its successor and records the source', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', status: 'deprecated', superseded_by: 'BP-0002' },
      { id: 'BP-0002', version: '1.0.0' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "adopted"\n[select]\ninclude = ["BP-0002"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('add', 'BP-0001', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(lockOf(repo).practices['BP-0002'].selected_by).toContain('superseded:BP-0001');
    } finally {
      repo.cleanup();
    }
  });

  test('adds a filter and reports newly selected practices', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('add', '--domain', 'D.SEC.*', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = jsonOf(r);
      expect(j.added).toEqual([]);
      expect(j.newlySelected).toEqual(['BP-0002']);
      expect(manifestOf(repo).select.domains).toEqual(['D.SWE.CLI', 'D.SEC.*']);
      expect(lockOf(repo).practices['BP-0002']).toBeDefined();
    } finally {
      repo.cleanup();
    }
  });

  test('an unknown filter or no arguments exits without writing', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockRepo(repo);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      expect(run('add', '--domain', 'D.NOPE.*', '--root', repo.root).code).toBe(1);
      expect(run('add', '--root', repo.root).code).toBe(2);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
    } finally {
      repo.cleanup();
    }
  });

  test('--dry-run writes nothing', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const lockBefore = readFileSync(join(repo.root, LOCK), 'utf8');
      const r = run('add', 'BP-0002', '--dry-run', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(jsonOf(r).dryRun).toBe(true);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(lockBefore);
    } finally {
      repo.cleanup();
    }
  });

  test('a config on a deprecated practice is rejected', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', status: 'deprecated', superseded_by: 'BP-0002' },
      { id: 'BP-0002', version: '1.0.0' },
    ]);
    try {
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const r = run('add', 'BP-0001', '--mode', 'advise', '--root', repo.root);
      expect(r.code).toBe(1);
      expect(r.err).toContain('deprecated');
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
    } finally {
      repo.cleanup();
    }
  });

  test('a failed add restores the manifest', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      mkdirSync(join(repo.root, '.agentpractices', 'BP-0002@1.0.0.md'), { recursive: true });
      const r = run('add', 'BP-0002', '--root', repo.root);
      expect(r.code).toBe(1);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
      expect(lockOf(repo).practices['BP-0002']).toBeUndefined();
    } finally {
      repo.cleanup();
    }
  });
});

describe('remove', () => {
  test('an explicit-only practice leaves include and adds no exclude', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0002"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('remove', 'BP-0002', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = jsonOf(r);
      expect(j.removed).toEqual(['BP-0002']);
      expect(j.excluded).toEqual([]);
      const manifest = manifestOf(repo);
      expect(manifest.select.include).toEqual([]);
      expect(manifest.select.exclude).toEqual([]);
      expect(lockOf(repo).practices['BP-0002']).toBeUndefined();
    } finally {
      repo.cleanup();
    }
  });

  test('a filter-selected practice needs a reason and becomes excluded', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      await lockRepo(repo);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      expect(run('remove', 'BP-0001', '--root', repo.root).code).toBe(2);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);

      const r = run('remove', 'BP-0001', '--reason', 'retired', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = jsonOf(r);
      expect(j.removed).toEqual(['BP-0001']);
      expect(j.excluded).toEqual(['BP-0001']);
      const manifest = manifestOf(repo);
      expect(manifest.select.exclude).toEqual(['BP-0001']);
      expect(manifest.practice['BP-0001'].mode).toBe('off');
      expect(manifest.practice['BP-0001'].reason).toBe('retired');
      expect(lockOf(repo).practices['BP-0001']).toBeUndefined();
      expect(lockOf(repo).practices['BP-0002']).toBeDefined();
    } finally {
      repo.cleanup();
    }
  });

  test('an id that is neither included nor selected exits 1', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      expect(run('remove', 'BP-0002', '--root', repo.root).code).toBe(1);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
    } finally {
      repo.cleanup();
    }
  });

  test('--dry-run writes nothing', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockRepo(repo);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const lockBefore = readFileSync(join(repo.root, LOCK), 'utf8');
      const r = run('remove', 'BP-0001', '--reason', 'x', '--dry-run', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(jsonOf(r).dryRun).toBe(true);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(lockBefore);
    } finally {
      repo.cleanup();
    }
  });

  test('removes a waiver for the removed practice', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      const m = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001", "BP-0002"]\n[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n',
      );
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const r = run('remove', 'BP-0001', '--reason', 'retired', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(jsonOf(r).waiversRemoved).toEqual(['BP-0001 r1']);
      expect(manifestOf(repo).waiver).toEqual([]);
    } finally {
      repo.cleanup();
    }
  });

  test('removes a successor that is in the lock through supersession', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.OLD', status: 'deprecated', superseded_by: 'BP-0002' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.NEW' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.OLD.*"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      expect(lockOf(repo).practices['BP-0002']).toBeDefined();
      const r = run('remove', 'BP-0002', '--reason', 'retired', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      expect(jsonOf(r).excluded).toEqual(['BP-0002']);
      expect(lockOf(repo).practices['BP-0002']).toBeUndefined();
    } finally {
      repo.cleanup();
    }
  });
});

describe('transaction', () => {
  test('a catalogue failure leaves the manifest and lock byte-identical', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' },
    ]);
    try {
      const m = manifestFor(repo, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\ninclude = ["BP-0001"]\n');
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const before = readFileSync(join(repo.root, MANIFEST), 'utf8');
      const lockBefore = readFileSync(join(repo.root, LOCK), 'utf8');
      rmSync(join(repo.root, 'catalog.json'));
      expect(run('add', 'BP-0002', '--root', repo.root).code).toBe(1);
      expect(readFileSync(join(repo.root, MANIFEST), 'utf8')).toBe(before);
      expect(readFileSync(join(repo.root, LOCK), 'utf8')).toBe(lockBefore);
    } finally {
      repo.cleanup();
    }
  });
});
