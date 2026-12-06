// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../src/lib/catalog';
import { IntegrityError, StaleError } from '../src/lib/errors';
import { sha256Hex } from '../src/lib/hash';
import {
  applyLock,
  locksEqual,
  planLock,
  readLock,
  serializeLock,
  type Lock,
  type PlanLockOptions,
} from '../src/lib/lock';
import { manifestSha256, type Manifest } from '../src/lib/manifest';
import { resolveSelection } from '../src/lib/resolve';
import { readVendored } from '../src/lib/vendored';
import { makeRepo, manifestFor, updateRepo, type Repo } from './helpers';

const catalogue = (repo: Repo) => loadCatalog(repo.catalogUrl, repo.transport);

const planOf = async (repo: Repo, opts: Partial<PlanLockOptions> = {}) => {
  const catalog = await catalogue(repo);
  const manifest: Manifest = opts.manifest ?? repo.manifest;
  const manifestRaw = opts.manifestRaw ?? repo.manifestRaw;
  const resolution = opts.resolution ?? resolveSelection(manifest, catalog);
  const existing = opts.existing === undefined ? await readLock(repo.root) : opts.existing;
  return planLock({
    root: repo.root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing,
    transport: repo.transport,
    upgrade: false,
    allowMajor: false,
    today: '2026-12-06',
    ...opts,
  });
};

describe('lock shape', () => {
  test('builds the spec fields from a catalogue', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      const plan = await planOf(repo);
      const lock = plan.lock;
      const entry = (await catalogue(repo)).byId.get('BP-0001')!;
      const raw = readFileSync(join(repo.root, 'md', 'BP-0001@1.0.0.md'), 'utf8');
      expect(lock.lockfileVersion).toBe(1);
      expect(lock.manifest_sha256).toBe(manifestSha256(repo.manifestRaw));
      expect(Object.keys(lock.practices)).toEqual(['BP-0001', 'BP-0002']);
      expect(lock.catalog).toEqual({
        url: repo.catalogUrl,
        version: 1,
        taxonomy_version: '0.0.0',
        generated: '2026-12-06T00:00:00.000Z',
      });
      const p = lock.practices['BP-0001'];
      expect(p.version).toBe('1.0.0');
      expect(p.content_hash).toBe(entry.content_hash);
      expect(p.file_sha256).toBe(sha256Hex(raw));
      expect(p.vendored).toBe('.agentpractices/BP-0001@1.0.0.md');
      expect(p.rules).toEqual([{ n: 1, keyword: 'MUST' }, { n: 2, keyword: 'SHOULD' }]);
      expect(p.selected_by).toEqual(['explicit', 'all']);
      expect(p.mode).toBe('enforce');
      expect(lock.waivers).toEqual([]);
      expect(plan.added).toEqual(['BP-0001', 'BP-0002']);
      expect(plan.fetched.size).toBe(2);
      expect(plan.changed).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('two plans serialize byte-identically', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      const a = await planOf(repo);
      const b = await planOf(repo);
      expect(serializeLock(a.lock)).toBe(serializeLock(b.lock));
      expect(serializeLock(a.lock).endsWith('\n')).toBe(true);
      expect(serializeLock(a.lock)).toContain('\n  "catalog": {');
    } finally {
      repo.cleanup();
    }
  });
});

describe('waivers', () => {
  test('copies waivers sorted by practice and rule, with the reason', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001", "BP-0002"]\n' +
          '[[waiver]]\npractice = "BP-0002"\nrule = 1\nreason = "second"\nexpires = "2027-03-31"\napproved_by = "x"\n' +
          '[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "first"\nexpires = "2027-03-31"\napproved_by = "y"\n',
      );
      const plan = await planOf(repo, { manifest, manifestRaw });
      expect(plan.lock.waivers.map((w) => w.practice)).toEqual(['BP-0001', 'BP-0002']);
      expect(plan.lock.waivers[0].reason).toBe('first');
      expect(plan.lock.waivers[1].approved_by).toBe('x');
    } finally {
      repo.cleanup();
    }
  });
});

describe('apply and read', () => {
  test('writes vendored files and the lock, then reads them back', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      const plan = await planOf(repo);
      const result = await applyLock(plan, repo.root);
      expect(result.changed).toBe(true);
      expect(result.fetched).toEqual(['BP-0001', 'BP-0002']);
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-0001@1.0.0.md'))).toBe(true);
      const lock = await readLock(repo.root);
      expect(lock).not.toBeNull();
      expect(locksEqual(lock!, plan.lock)).toBe(true);
      const again = await planOf(repo);
      expect(again.changed).toBe(false);
      expect(again.fetched.size).toBe(0);
    } finally {
      repo.cleanup();
    }
  });
});

describe('retention and upgrade', () => {
  test('keeps a locked version when the catalogue has a newer one and no upgrade is requested', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.0.1' }, { id: 'BP-0002', version: '1.0.0' }]);
      const plan = await planOf(next);
      expect(plan.lock.practices['BP-0001'].version).toBe('1.0.0');
      expect(plan.upgraded).toEqual([]);
      expect(plan.fetched.size).toBe(0);
      expect(plan.changed).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('upgrade moves patch and minor; upgrade-practice narrows it', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.2.0' }, { id: 'BP-0002', version: '1.0.1' }]);
      const all = await planOf(next, { upgrade: true });
      expect(all.lock.practices['BP-0001'].version).toBe('1.2.0');
      expect(all.lock.practices['BP-0002'].version).toBe('1.0.1');
      expect(all.upgraded.sort()).toEqual(['BP-0001', 'BP-0002']);

      const one = await planOf(next, { upgrade: true, upgradePractice: 'BP-0001' });
      expect(one.lock.practices['BP-0001'].version).toBe('1.2.0');
      expect(one.lock.practices['BP-0002'].version).toBe('1.0.0');
      expect(one.upgraded).toEqual(['BP-0001']);
    } finally {
      repo.cleanup();
    }
  });

  test('a major move needs allowMajor, and then removes tighten, enforce and waivers', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '2.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
      await expect(planOf(next, { upgrade: true })).rejects.toThrow(StaleError);

      const { manifest, manifestRaw } = manifestFor(
        next,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001", "BP-0002"]\n[practice."BP-0001"]\nmode = "enforce"\ntighten = [2]\nenforce = [{ rule = 2, check = "reviewer" }]\n[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n',
      );
      const major = await planOf(next, { manifest, manifestRaw, upgrade: true, allowMajor: true });
      expect(major.manifestChanged).toBe(true);
      expect(major.manifest.practice['BP-0001'].tighten).toEqual([]);
      expect(major.manifest.practice['BP-0001'].enforce).toEqual([]);
      expect(major.manifest.waiver).toEqual([]);
      expect(major.warnings.some((w) => w.includes('major upgrade'))).toBe(true);
      expect(major.lock.practices['BP-0001'].version).toBe('2.0.0');
      expect(major.lock.practices['BP-0001'].tighten).toEqual([]);
    } finally {
      repo.cleanup();
    }
  });

  test('a catalogue rollback and a same-version hash change are integrity failures', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);

      const older = updateRepo(repo, [{ id: 'BP-0001', version: '0.9.0' }]);
      await expect(planOf(older)).rejects.toThrow(IntegrityError);

      const changed = updateRepo(repo, [{ id: 'BP-0001', version: '1.0.0', body: '## Rules\n\n1. **MUST** changed.\n' }]);
      await expect(planOf(changed)).rejects.toThrow(IntegrityError);
    } finally {
      repo.cleanup();
    }
  });
});

describe('catalogue metadata churn', () => {
  test('preserves generated when content identity is unchanged', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const path = join(repo.root, 'catalog.json');
      const cat = JSON.parse(readFileSync(path, 'utf8'));
      cat.generated = '2027-01-01T00:00:00.000Z';
      writeFileSync(path, JSON.stringify(cat, null, 2) + '\n');

      const plan = await planOf(repo);
      expect(plan.lock.catalog.generated).toBe('2026-12-06T00:00:00.000Z');
      expect(plan.changed).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('takes the new generated when a practice version changes', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.0.1' }]);
      const path = join(repo.root, 'catalog.json');
      const cat = JSON.parse(readFileSync(path, 'utf8'));
      cat.generated = '2027-02-01T00:00:00.000Z';
      writeFileSync(path, JSON.stringify(cat, null, 2) + '\n');
      const plan = await planOf(next, { upgrade: true });
      expect(plan.lock.catalog.generated).toBe('2027-02-01T00:00:00.000Z');
    } finally {
      repo.cleanup();
    }
  });
});

describe('apply order and failure recovery', () => {
  test('a vendored write failure leaves the old lock and its files intact', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const old = await readLock(repo.root);
      const next = updateRepo(repo, [{ id: 'BP-0001', version: '1.0.1' }]);
      const plan = await planOf(next, { upgrade: true });
      await expect(
        applyLock(plan, repo.root, {
          writeVendored: async () => {
            throw new Error('disk full');
          },
        }),
      ).rejects.toThrow(/disk full/);
      const after = await readLock(repo.root);
      expect(after).not.toBeNull();
      expect(locksEqual(after as Lock, old as Lock)).toBe(true);
      expect(await readVendored(repo.root, old as Lock, 'BP-0001')).toContain('BP-0001');
    } finally {
      repo.cleanup();
    }
  });

  test('a prune failure warns, keeps the new lock, and a re-run converges', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0' }]);
    try {
      await applyLock(await planOf(repo), repo.root);
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\nexclude = ["BP-0002"]\n[practice."BP-0002"]\nmode = "off"\nreason = "removed"\n',
      );
      const plan = await planOf(repo, { manifest, manifestRaw });
      expect(plan.removed).toContain('BP-0002');
      expect(plan.prune).toContain('.agentpractices/BP-0002@1.0.0.md');

      const result = await applyLock(plan, repo.root, {
        pruneVendored: async () => {
          throw new Error('prune failed');
        },
      });
      expect(result.changed).toBe(true);
      expect(result.warnings.some((w) => w.includes('prune failed'))).toBe(true);
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-0002@1.0.0.md'))).toBe(true);
      const lock = await readLock(repo.root);
      expect(Object.keys(lock!.practices)).toEqual(['BP-0001']);

      const rerun = await planOf(repo, { manifest, manifestRaw });
      const cleaned = await applyLock(rerun, repo.root);
      expect(cleaned.deleted).toContain('.agentpractices/BP-0002@1.0.0.md');
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-0002@1.0.0.md'))).toBe(false);
    } finally {
      repo.cleanup();
    }
  });
});
