// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../src/lib/catalog';
import { check } from '../src/lib/commands/check';
import { sha256Hex } from '../src/lib/hash';
import { applyLock, planLock, readLock, serializeLock } from '../src/lib/lock';
import { resolveSelection } from '../src/lib/resolve';
import { makeRepo, manifestFor, updateRepo, type Repo } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');
const LOCK = 'agentpractices.lock.json';
const MANIFEST = 'agentpractices.toml';
const VENDORED = '.agentpractices/BP-0001@1.0.0.md';

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

const lockAt = async (repo: Repo, manifest = repo.manifest, manifestRaw = repo.manifestRaw) => {
  const catalog = await loadCatalog(repo.catalogUrl, repo.transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root: repo.root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing: await readLock(repo.root),
    transport: repo.transport,
    upgrade: false,
    allowMajor: false,
    today: '2026-12-06',
  });
  await applyLock(plan, repo.root);
  writeFileSync(join(repo.root, MANIFEST), manifestRaw);
};

const checkCLI = (repo: Repo, ...extra: string[]) => {
  const r = run('check', '--root', repo.root, '--json', ...extra);
  return { ...r, json: r.out ? JSON.parse(r.out) : null };
};

const severity = (json: any, re: RegExp) => json.problems.some((p: any) => re.test(p.message) || re.test(p.code));

describe('local integrity', () => {
  test('a correct repo exits 0', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      const r = checkCLI(repo);
      expect(r.code).toBe(0);
      expect(r.json.ok).toBe(true);
      expect(r.json.problems).toEqual([]);
      expect(r.json.frozen).toBe(false);
    } finally {
      repo.cleanup();
    }
  });

  test('a tampered, missing, or wrongly pathed vendored file exits 3', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      rmSync(join(repo.root, VENDORED));
      expect(checkCLI(repo).code).toBe(3);
      writeFileSync(join(repo.root, VENDORED), '## Truncated');
      expect(checkCLI(repo).code).toBe(3);

      const raw = JSON.parse(readFileSync(join(repo.root, LOCK), 'utf8'));
      raw.practices['BP-0001'].vendored = '.agentpractices/BP-0001@9.9.9.md';
      writeFileSync(join(repo.root, LOCK), JSON.stringify(raw, null, 2) + '\n');
      expect(checkCLI(repo).code).toBe(3);
    } finally {
      repo.cleanup();
    }
  });

  test('a lock edited to match a tampered file still exits 3', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      const path = join(repo.root, VENDORED);
      const tampered = readFileSync(path, 'utf8') + '\nchanged\n';
      writeFileSync(path, tampered);
      const lock = (await readLock(repo.root))!;
      lock.practices['BP-0001'].file_sha256 = sha256Hex(tampered);
      writeFileSync(join(repo.root, LOCK), serializeLock(lock));
      expect(checkCLI(repo).code).toBe(3);
      const frozen = await check({
        root: repo.root,
        frozen: true,
        transport: {
          get: async () => {
            throw new Error('frozen must not fetch');
          },
        },
      });
      expect(frozen.exitCode).toBe(3);
    } finally {
      repo.cleanup();
    }
  });

  test('a lock whose rules differ from the vendored bytes exits 3', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      const lock = (await readLock(repo.root))!;
      lock.practices['BP-0001'].rules = [{ n: 1, keyword: 'MAY' }];
      writeFileSync(join(repo.root, LOCK), serializeLock(lock));
      expect(checkCLI(repo).code).toBe(3);
    } finally {
      repo.cleanup();
    }
  });

  test('a manifest edit exits 2', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      writeFileSync(join(repo.root, MANIFEST), readFileSync(join(repo.root, MANIFEST), 'utf8') + '\n# edited\n');
      const r = checkCLI(repo);
      expect(r.code).toBe(2);
      expect(severity(r.json, /E_STALE_MANIFEST/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });
});

describe('config', () => {
  test('an expired waiver exits 1', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2020-01-01"\napproved_by = "x"\n',
      );
      const r = checkCLI(repo);
      expect(r.code).toBe(1);
      expect(severity(r.json, /expired/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a waiver on a SHOULD rule exits 1', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[[waiver]]\npractice = "BP-0001"\nrule = 2\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n',
      );
      const r = checkCLI(repo);
      expect(r.code).toBe(1);
      expect(severity(r.json, /not MUST/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a binding to a missing rule exits 1', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[practice."BP-0001"]\nenforce = [{ rule = 99, check = "reviewer" }]\n',
      );
      const r = checkCLI(repo);
      expect(r.code).toBe(1);
      expect(severity(r.json, /missing rule 99/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('tighten on a MUST rule exits 1', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      manifestFor(repo, 'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[practice."BP-0001"]\ntighten = [1]\n');
      const r = checkCLI(repo);
      expect(r.code).toBe(1);
      expect(severity(r.json, /not SHOULD/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('an exclude without mode off and reason exits 1, and a malformed lock exits 1', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      writeFileSync(join(repo.root, MANIFEST), `schema = 1\ncatalog = "${repo.catalogUrl}"\n[select]\nexclude = ["BP-0001"]\n`);
      expect(checkCLI(repo).code).toBe(1);
      writeFileSync(join(repo.root, LOCK), 'not json');
      expect(checkCLI(repo).code).toBe(1);
    } finally {
      repo.cleanup();
    }
  });
});

describe('online stale and integrity', () => {
  test('a patch with policy auto exits 2', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      updateRepo(repo, [{ id: 'BP-0001', version: '1.0.1' }]);
      const r = checkCLI(repo);
      expect(r.code).toBe(2);
      expect(severity(r.json, /patch/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a patch with policy pr exits 0 with an informational line', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ninclude = ["BP-0001"]\n[update]\npatch = "pr"\n',
      );
      await lockAt(repo, manifest, manifestRaw);
      updateRepo(repo, [{ id: 'BP-0001', version: '1.0.1' }]);
      const r = checkCLI(repo);
      expect(r.code).toBe(0);
      expect(r.json.problems.some((p: any) => p.severity === 'info' && p.message.includes('patch'))).toBe(true);
      expect(r.json.problems.some((p: any) => p.code === 'W_UNAUTHENTICATED')).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a major update with policy manual exits 0', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      updateRepo(repo, [{ id: 'BP-0001', version: '2.0.0' }]);
      const r = checkCLI(repo);
      expect(r.code).toBe(0);
      expect(r.json.problems.some((p: any) => p.severity === 'info' && p.message.includes('major'))).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a same-version hash change, a rollback, and a missing practice exit 3', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }, { id: 'BP-0002', version: '1.0.0', domain: 'D.SWE.CLI' }]);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n',
      );
      await lockAt(repo, manifest, manifestRaw);

      const same = updateRepo(repo, [
        { id: 'BP-0001', version: '1.0.0', body: '## Rules\n\n1. **MUST** changed.\n' },
        { id: 'BP-0002', version: '1.0.0' },
      ]);
      expect(checkCLI(same).code).toBe(3);

      const older = updateRepo(repo, [{ id: 'BP-0001', version: '0.9.0' }, { id: 'BP-0002', version: '1.0.0' }]);
      expect(checkCLI(older).code).toBe(3);

      const missing = updateRepo(repo, [{ id: 'BP-0001', version: '1.0.0' }]);
      const r = checkCLI(missing);
      expect(r.code).toBe(3);
      expect(severity(r.json, /BP-0002/)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });

  test('a new match and a lost match exit 2', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' }]);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n',
      );
      await lockAt(repo, manifest, manifestRaw);
      const more = updateRepo(repo, [
        { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
        { id: 'BP-0002', version: '1.0.0', domain: 'D.SWE.CLI' },
      ]);
      expect(checkCLI(more).code).toBe(2);

      manifestFor(more, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n');
      const repo2 = makeRepo([{ id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' }, { id: 'BP-0002', version: '1.0.0', domain: 'D.SEC.INJ' }]);
      try {
        const first = manifestFor(repo2, 'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n');
        await lockAt(repo2, first.manifest, first.manifestRaw);
        manifestFor(repo2, 'channel = "include-draft"\n[select]\ndomains = ["D.SEC.INJ"]\n');
        expect(checkCLI(repo2).code).toBe(2);
      } finally {
        repo2.cleanup();
      }
    } finally {
      repo.cleanup();
    }
  });

  test('a deprecated lock entry with a successor exits 2', async () => {
    const repo = makeRepo([
      { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
      { id: 'BP-0002', version: '1.0.0', domain: 'D.SWE.CLI' },
    ]);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "include-draft"\n[select]\ndomains = ["D.SWE.CLI"]\n',
      );
      await lockAt(repo, manifest, manifestRaw);
      updateRepo(repo, [
        { id: 'BP-0001', version: '1.0.1', status: 'deprecated', superseded_by: 'BP-0002', domain: 'D.SWE.CLI' },
        { id: 'BP-0002', version: '1.0.0', domain: 'D.SWE.CLI' },
      ]);
      expect(checkCLI(repo).code).toBe(2);
    } finally {
      repo.cleanup();
    }
  });
});

describe('modes and precedence', () => {
  test('--frozen makes no transport call and still catches a tamper', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      writeFileSync(join(repo.root, VENDORED), '## Truncated');
      const result = await check({
        root: repo.root,
        frozen: true,
        transport: {
          get: async () => {
            throw new Error('frozen must not fetch');
          },
        },
      });
      expect(result.frozen).toBe(true);
      expect(result.exitCode).toBe(3);
    } finally {
      repo.cleanup();
    }
  });

  test('--quiet suppresses the success line', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      const r = run('check', '--root', repo.root, '--quiet');
      expect(r.code).toBe(0);
      expect(r.out).toBe('');
    } finally {
      repo.cleanup();
    }
  });

  test('integrity outranks stale and config', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      writeFileSync(join(repo.root, VENDORED), '## Truncated');
      writeFileSync(join(repo.root, MANIFEST), readFileSync(join(repo.root, MANIFEST), 'utf8') + '\n# edited\n');
      expect(checkCLI(repo).code).toBe(3);
    } finally {
      repo.cleanup();
    }
  });

  test('JSON carries the exit code', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      const r = checkCLI(repo);
      expect(r.json.command).toBe('check');
      expect(r.json.exitCode).toBe(0);
      expect(r.json.exitCode).toBe(r.code);
      expect(Array.isArray(r.json.problems)).toBe(true);
    } finally {
      repo.cleanup();
    }
  });
});

describe('lock drift', () => {
  const editLock = (repo: Repo, edit: (lock: any) => void) => {
    const lock = JSON.parse(readFileSync(join(repo.root, LOCK), 'utf8'));
    edit(lock);
    writeFileSync(join(repo.root, LOCK), serializeLock(lock));
  };
  const frozenCheck = (repo: Repo) =>
    check({
      root: repo.root,
      frozen: true,
      transport: {
        get: async () => {
          throw new Error('frozen must not fetch');
        },
      },
    });

  test('a mode edit is stale offline and online', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      editLock(repo, (lock) => { lock.practices['BP-0001'].mode = 'advise'; });
      expect((await frozenCheck(repo)).exitCode).toBe(2);
      expect(checkCLI(repo).code).toBe(2);
    } finally {
      repo.cleanup();
    }
  });

  test('a tighten or enforce edit is stale offline', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      editLock(repo, (lock) => { lock.practices['BP-0001'].tighten = [2]; });
      expect((await frozenCheck(repo)).exitCode).toBe(2);

      editLock(repo, (lock) => {
        lock.practices['BP-0001'].tighten = [];
        lock.practices['BP-0001'].enforce = [{ rule: 1, check: 'reviewer' }];
      });
      expect((await frozenCheck(repo)).exitCode).toBe(2);
    } finally {
      repo.cleanup();
    }
  });

  test('a waiver invented in the lock is stale offline', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      editLock(repo, (lock) => {
        lock.waivers = [{ practice: 'BP-0001', rule: 1, reason: 'x', expires: '2027-03-31', approved_by: 'x' }];
      });
      expect((await frozenCheck(repo)).exitCode).toBe(2);
    } finally {
      repo.cleanup();
    }
  });

  test('metadata drift is stale online', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      editLock(repo, (lock) => { lock.practices['BP-0001'].selected_by = ['all']; });
      expect(checkCLI(repo).code).toBe(2);
    } finally {
      repo.cleanup();
    }
  });

  test('an edited same-version md_url is integrity online', async () => {
    const repo = makeRepo([{ id: 'BP-0001', version: '1.0.0' }]);
    try {
      await lockAt(repo);
      editLock(repo, (lock) => { lock.practices['BP-0001'].md_url = 'https://example.test/other.md'; });
      expect(checkCLI(repo).code).toBe(3);
    } finally {
      repo.cleanup();
    }
  });
});
