// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../src/lib/catalog';
import { IntegrityError } from '../src/lib/errors';
import { sha256Hex } from '../src/lib/hash';
import { applyLock, planLock, readLock, serializeLock, type Lock } from '../src/lib/lock';
import { resolveSelection } from '../src/lib/resolve';
import { applySync, planSync } from '../src/lib/commands/sync';
import { readVendored } from '../src/lib/vendored';
import { makeRepo, type Repo } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');
const VENDORED = '.agentpractices/BP-0001@1.0.0.md';

const setup = async (): Promise<{ repo: Repo; lock: Lock }> => {
  const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
  const catalog = await loadCatalog(repo.catalogUrl, repo.transport);
  const resolution = resolveSelection(repo.manifest, catalog);
  const plan = await planLock({
    root: repo.root,
    manifest: repo.manifest,
    manifestRaw: repo.manifestRaw,
    catalog,
    resolution,
    existing: null,
    transport: repo.transport,
    upgrade: false,
    allowMajor: false,
    today: '2026-12-06',
  });
  await applyLock(plan, repo.root);
  const lock = (await readLock(repo.root)) as Lock;
  return { repo, lock };
};

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

describe('planSync', () => {
  test('a clean repo keeps both files', async () => {
    const { repo, lock } = await setup();
    try {
      const plan = await planSync({ root: repo.root, lock, transport: repo.transport, frozen: false });
      expect(plan.fetched).toEqual([]);
      expect(plan.kept).toEqual(['BP-0001', 'BP-0002']);
      expect(plan.verified).toEqual(['BP-0001', 'BP-0002']);
      expect(plan.deleted).toEqual([]);
    } finally {
      repo.cleanup();
    }
  });

  test('a missing file is fetched online and repaired', async () => {
    const { repo, lock } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const plan = await planSync({ root: repo.root, lock, transport: repo.transport, frozen: false });
      expect(plan.fetched.map((f) => f.id)).toEqual(['BP-0001']);
      expect(plan.kept).toEqual(['BP-0002']);
      await applySync(plan, repo.root);
      expect(await readVendored(repo.root, lock, 'BP-0001')).toContain('BP-0001');
    } finally {
      repo.cleanup();
    }
  });

  test('a corrupt file is fetched online and repaired', async () => {
    const { repo, lock } = await setup();
    try {
      writeFileSync(join(repo.root, VENDORED), '## Truncated');
      const plan = await planSync({ root: repo.root, lock, transport: repo.transport, frozen: false });
      expect(plan.fetched.map((f) => f.id)).toEqual(['BP-0001']);
      await applySync(plan, repo.root);
      expect(await readVendored(repo.root, lock, 'BP-0001')).toContain('## Rules');
    } finally {
      repo.cleanup();
    }
  });

  test('frozen fails on a missing or corrupt file and never fetches', async () => {
    const { repo, lock } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      await expect(planSync({ root: repo.root, lock, transport: null, frozen: true })).rejects.toThrow(IntegrityError);
      writeFileSync(join(repo.root, VENDORED), '## Truncated');
      await expect(planSync({ root: repo.root, lock, transport: null, frozen: true })).rejects.toThrow(IntegrityError);
    } finally {
      repo.cleanup();
    }
  });

  test('a lock edited to match a tampered file still fails integrity and leaves the file unchanged', async () => {
    const { repo, lock } = await setup();
    try {
      const path = join(repo.root, VENDORED);
      const tampered = readFileSync(path, 'utf8') + '\nchanged\n';
      writeFileSync(path, tampered);
      const edited = structuredClone(lock);
      edited.practices['BP-0001'].file_sha256 = sha256Hex(tampered);
      await expect(planSync({ root: repo.root, lock: edited, transport: repo.transport, frozen: false })).rejects.toThrow(
        IntegrityError,
      );
      expect(readFileSync(path, 'utf8')).toBe(tampered);
    } finally {
      repo.cleanup();
    }
  });

  test('deletes unreferenced pinned copies and preserves unknown files', async () => {
    const { repo, lock } = await setup();
    try {
      writeFileSync(join(repo.root, '.agentpractices', 'BP-9999@1.0.0.md'), 'x');
      writeFileSync(join(repo.root, '.agentpractices', 'README.md'), 'x');
      const plan = await planSync({ root: repo.root, lock, transport: repo.transport, frozen: false });
      expect(plan.deleted).toEqual(['.agentpractices/BP-9999@1.0.0.md']);
      await applySync(plan, repo.root);
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-9999@1.0.0.md'))).toBe(false);
      expect(existsSync(join(repo.root, '.agentpractices', 'README.md'))).toBe(true);
    } finally {
      repo.cleanup();
    }
  });
});

describe('sync command', () => {
  test('repairs online and reports JSON', async () => {
    const { repo } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const r = run('sync', '--root', repo.root, '--json');
      expect(r.code).toBe(0);
      const j = JSON.parse(r.out);
      expect(j.command).toBe('sync');
      expect(j.fetched).toEqual(['BP-0001']);
      expect(j.dryRun).toBe(false);
      expect(existsSync(join(repo.root, VENDORED))).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('--dry-run writes nothing', async () => {
    const { repo } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const r = run('sync', '--root', repo.root, '--dry-run', '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).dryRun).toBe(true);
      expect(existsSync(join(repo.root, VENDORED))).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('--frozen exits 3 on a missing file', async () => {
    const { repo } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const r = run('sync', '--root', repo.root, '--frozen');
      expect(r.code).toBe(3);
      expect(r.err).toContain('missing');
    } finally {
      repo.cleanup();
    }
  });

  test('a changed manifest is a warning, not a failure', async () => {
    const { repo } = await setup();
    try {
      writeFileSync(join(repo.root, 'agentpractices.toml'), readFileSync(join(repo.root, 'agentpractices.toml'), 'utf8') + '\n# changed\n');
      const r = run('sync', '--root', repo.root);
      expect(r.code).toBe(0);
      expect(r.err).toContain('changed since the lock');
    } finally {
      repo.cleanup();
    }
  });

  test('a date-only upstream change is stale, not integrity, and lock re-pins it', async () => {
    const { repo } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const md = join(repo.root, 'md', 'BP-0001@1.0.0.md');
      writeFileSync(md, readFileSync(md, 'utf8').replace('reviewed: 2026-12-01', 'reviewed: 2026-12-02'));

      const r = run('sync', '--root', repo.root);
      expect(r.code).toBe(2);
      expect(r.err).toContain('re-pin');
      expect(existsSync(join(repo.root, VENDORED))).toBe(false);

      expect(run('lock', '--root', repo.root).code).toBe(0);
      expect(run('sync', '--root', repo.root).code).toBe(0);
    } finally {
      repo.cleanup();
    }
  });

  test('an upstream that serves a different version at the old md_url is integrity', async () => {
    const { repo, lock } = await setup();
    try {
      rmSync(join(repo.root, VENDORED));
      const md = join(repo.root, 'md', 'BP-0001@1.0.0.md');
      writeFileSync(md, readFileSync(md, 'utf8').replace('version: 1.0.0', 'version: 1.0.1'));
      await expect(planSync({ root: repo.root, lock, transport: repo.transport, frozen: false })).rejects.toThrow(IntegrityError);
      expect(existsSync(join(repo.root, VENDORED))).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('a lock catalogue URL that differs from the manifest is stale', async () => {
    const { repo, lock } = await setup();
    try {
      const edited = structuredClone(lock);
      edited.catalog.url = 'https://evil.test/catalog.json';
      writeFileSync(join(repo.root, 'agentpractices.lock.json'), serializeLock(edited));
      const r = run('sync', '--root', repo.root);
      expect(r.code).toBe(2);
      expect(r.err).toContain('catalogue URL');
    } finally {
      repo.cleanup();
    }
  });
});
