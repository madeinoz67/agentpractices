// author: Stephen Eaton
// #406 interim warning: until selecting a blueprint installs its members (`select.blueprints`),
// `lock` warns when a selected blueprint has members missing from the lock. Warning only — the
// exit code, the lock file and the installed files do not change.
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../src/lib/catalog';
import { planLock, readLock, type PlanLockOptions } from '../src/lib/lock';
import type { Manifest } from '../src/lib/manifest';
import { resolveSelection } from '../src/lib/resolve';
import { lockRepo, makeRepo, manifestFor, updateRepo, type PracticeSpec, type Repo } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');

/** Two blueprints over two members, one member shared, each practice in its own domain so a
 *  `select.domains` filter scopes the selection exactly (an empty filter selects everything). */
const BASE: PracticeSpec[] = [
  { id: 'BP-9101', version: '1.0.0', domain: 'D.SWE.CLI' },
  { id: 'BP-9102', version: '1.0.0', domain: 'D.SWE.CLI' },
  {
    id: 'BP-9100', version: '1.0.0', type: 'blueprint', domain: 'D.AGT.WF',
    composes: [{
      slot: 'Check',
      members: [
        { id: 'BP-9101', phase: 1, need: 'required', why: 'the controller decides done' },
        { id: 'BP-9102', phase: 2, need: 'optional', why: 'keeps one source of truth' },
      ],
    }],
  },
  {
    id: 'BP-9103', version: '1.0.0', type: 'blueprint', domain: 'D.AGT.SKL',
    composes: [{ slot: 'Check', members: [{ id: 'BP-9102', phase: 1, need: 'required', why: 'shared member' }] }],
  },
];

const planOf = async (repo: Repo, manifest: Manifest, manifestRaw: string, opts: Partial<PlanLockOptions> = {}) => {
  const catalog = await loadCatalog(repo.catalogUrl, repo.transport);
  return planLock({
    root: repo.root,
    manifest,
    manifestRaw,
    catalog,
    resolution: resolveSelection(manifest, catalog),
    existing: await readLock(repo.root),
    transport: repo.transport,
    upgrade: false,
    allowMajor: false,
    today: '2026-12-06',
    ...opts,
  });
};

const memberWarnings = (ws: string[]) => ws.filter((w) => w.includes('members missing from the lock'));

describe('the interim blueprint warning (#406)', () => {
  test('no blueprint selected: no warning', async () => {
    const repo = makeRepo(BASE);
    try {
      const { manifest, manifestRaw } = manifestFor(repo, '[select]\ndomains = ["D.SWE.CLI"]\n');
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings)).toEqual([]);
      expect(Object.keys(plan.lock.practices)).toEqual(['BP-9101', 'BP-9102']);
    } finally { repo.cleanup(); }
  });

  test('a selected blueprint with all members present: no warning', async () => {
    const repo = makeRepo(BASE);
    try {
      const { manifest, manifestRaw } = manifestFor(repo, '[select]\ndomains = ["D.AGT.*"]\ninclude = ["BP-9101", "BP-9102"]\n');
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings)).toEqual([]);
      expect(Object.keys(plan.lock.practices).sort()).toEqual(['BP-9100', 'BP-9101', 'BP-9102', 'BP-9103']);
    } finally { repo.cleanup(); }
  });

  test('some members missing: the warning names the blueprint and every missing member ID', async () => {
    const repo = makeRepo(BASE);
    try {
      const { manifest, manifestRaw } = manifestFor(repo, '[select]\ndomains = ["D.AGT.WF"]\n');
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings)).toEqual([
        'blueprint BP-9100 has members missing from the lock: BP-9101, BP-9102',
      ]);
    } finally { repo.cleanup(); }
  });

  test('a member the manifest excludes with a reason is left out of the warning', async () => {
    const repo = makeRepo(BASE);
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        '[select]\ndomains = ["D.AGT.WF"]\ninclude = ["BP-9101"]\nexclude = ["BP-9102"]\n\n[practice."BP-9102"]\nmode = "off"\nreason = "not wanted in this repository"\n',
      );
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings)).toEqual([]);
      expect(Object.keys(plan.lock.practices).sort()).toEqual(['BP-9100', 'BP-9101']);
      expect(plan.lock.practices['BP-9102']).toBeUndefined();
    } finally { repo.cleanup(); }
  });

  test('a member missing because it is draft and the channel is adopted says so', async () => {
    const repo = updateRepo(makeRepo(BASE), BASE.map((s) => (s.id === 'BP-9102' ? { ...s, status: 'draft' } : s)));
    try {
      const { manifest, manifestRaw } = manifestFor(
        repo,
        'channel = "adopted"\n\n[select]\ndomains = ["D.AGT.WF"]\ninclude = ["BP-9101"]\n',
      );
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings)).toEqual([
        'blueprint BP-9100 has members missing from the lock: BP-9102 (draft; the manifest channel is "adopted")',
      ]);
    } finally { repo.cleanup(); }
  });

  test('two blueprints that share a member each warn, each naming itself', async () => {
    const repo = makeRepo(BASE);
    try {
      const { manifest, manifestRaw } = manifestFor(repo, '[select]\ndomains = ["D.AGT.*"]\ninclude = ["BP-9101"]\n');
      const plan = await planOf(repo, manifest, manifestRaw);
      expect(memberWarnings(plan.warnings).sort()).toEqual([
        'blueprint BP-9100 has members missing from the lock: BP-9102',
        'blueprint BP-9103 has members missing from the lock: BP-9102',
      ]);
    } finally { repo.cleanup(); }
  });
});

describe('a held blueprint version (#406 review)', () => {
  /** v1 of the blueprint assembles BP-9101 and BP-9102. */
  const V1: PracticeSpec[] = [
    { id: 'BP-9101', version: '1.0.0', domain: 'D.SWE.CLI' },
    { id: 'BP-9102', version: '1.0.0', domain: 'D.SWE.CLI' },
    {
      id: 'BP-9100', version: '1.0.0', type: 'blueprint', domain: 'D.AGT.WF',
      composes: [{
        slot: 'Check',
        members: [
          { id: 'BP-9101', phase: 1, need: 'required', why: 'the controller decides done' },
          { id: 'BP-9102', phase: 2, need: 'optional', why: 'keeps one source of truth' },
        ],
      }],
    },
  ];
  /** The newer blueprint version adds BP-9103 and removes BP-9102. */
  const newer = (version: string): PracticeSpec[] => [
    { id: 'BP-9101', version: '1.0.0', domain: 'D.SWE.CLI' },
    { id: 'BP-9102', version: '1.0.0', domain: 'D.SWE.CLI' },
    { id: 'BP-9103', version: '1.0.0', domain: 'D.SWE.CLI' },
    {
      id: 'BP-9100', version, type: 'blueprint', domain: 'D.AGT.WF',
      composes: [{
        slot: 'Check',
        members: [
          { id: 'BP-9101', phase: 1, need: 'required', why: 'the controller decides done' },
          { id: 'BP-9103', phase: 2, need: 'optional', why: 'the newer member' },
        ],
      }],
    },
  ];

  test('held at an older version: the members come from the held version, not the catalogue newer one', async () => {
    const repo = makeRepo(V1);
    try {
      const all = manifestFor(repo, '[select]\ndomains = ["D.AGT.WF"]\ninclude = ["BP-9101", "BP-9102"]\n');
      await lockRepo(repo, all.manifest, all.manifestRaw);
      updateRepo(repo, newer('2.0.0'));
      const held = manifestFor(repo, '[select]\ndomains = ["D.AGT.WF"]\ninclude = ["BP-9101"]\n');
      const plan = await planOf(repo, held.manifest, held.manifestRaw);
      expect(plan.lock.practices['BP-9100'].version).toBe('1.0.0'); // no --upgrade: 2.0.0 is held out
      expect(memberWarnings(plan.warnings)).toEqual([
        'blueprint BP-9100 has members missing from the lock: BP-9102', // the held list; the newer list would say BP-9103
      ]);
    } finally { repo.cleanup(); }
  });

  test('upgraded: the members come from the catalogue version the lock moves to', async () => {
    const repo = makeRepo(V1);
    try {
      const all = manifestFor(repo, '[select]\ndomains = ["D.AGT.WF"]\ninclude = ["BP-9101", "BP-9102"]\n');
      await lockRepo(repo, all.manifest, all.manifestRaw);
      updateRepo(repo, newer('1.1.0'));
      const plan = await planOf(repo, all.manifest, all.manifestRaw, { upgrade: true });
      expect(plan.lock.practices['BP-9100'].version).toBe('1.1.0');
      expect(memberWarnings(plan.warnings)).toEqual([
        'blueprint BP-9100 has members missing from the lock: BP-9103', // the newer list; BP-9102 left it
      ]);
    } finally { repo.cleanup(); }
  });
});

describe('the warning changes nothing (#406)', () => {
  const run = (...args: string[]) => {
    const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
    return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
  };

  test('exit code 0, the lock file and the installed files unchanged', () => {
    const repo = makeRepo(BASE);
    try {
      manifestFor(repo, '[select]\ndomains = ["D.AGT.WF"]\n');
      const first = run('lock', '--root', repo.root);
      expect(first.code).toBe(0);
      expect(first.err).toContain('agentpractices: warning: blueprint BP-9100 has members missing from the lock: BP-9101, BP-9102');
      const lockBytes = readFileSync(join(repo.root, 'agentpractices.lock.json'), 'utf8');
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-9102@1.0.0.md'))).toBe(false);

      const again = run('lock', '--root', repo.root, '--json');
      expect(again.code).toBe(0);
      expect(JSON.parse(again.out).changed).toBe(false);
      expect(again.err).toContain('blueprint BP-9100 has members missing from the lock: BP-9101, BP-9102');
      expect(readFileSync(join(repo.root, 'agentpractices.lock.json'), 'utf8')).toBe(lockBytes);
      expect(existsSync(join(repo.root, '.agentpractices', 'BP-9102@1.0.0.md'))).toBe(false);
    } finally { repo.cleanup(); }
  });
});
