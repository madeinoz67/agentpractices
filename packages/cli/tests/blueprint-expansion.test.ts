// author: Stephen Eaton
// #406: selecting a blueprint in select.blueprints installs its members. These tests cover every
// row of the BP-0195 table on the issue (against a fixture that copies BP-0195's member list, so a
// later edit to the real page cannot break them) and every design decision recorded there.
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../src/lib/catalog';
import { ConfigError } from '../src/lib/errors';
import { sha256Hex } from '../src/lib/hash';
import { planLock, readLock, serializeLock, type PlanLockOptions } from '../src/lib/lock';
import { parseManifest } from '../src/lib/manifest';
import { resolveSelection } from '../src/lib/resolve';
import { lockRepo, makeRepo, manifestFor, updateRepo, type PracticeSpec, type Repo } from './helpers';

/**
 * BP-0195's member list as published at 1.0.1, frozen here as a fixture copy: per member its slot
 * order, phase, need and status. Three required members are adopted, one (the BP-0021 analogue,
 * member 16) is draft, and member 1 is the optional phase-1 BP-0186 analogue.
 */
const MEMBERS: Array<[n: number, phase: number, need: 'required' | 'optional', status: 'adopted' | 'draft']> = [
  [1, 1, 'optional', 'draft'], // Bootstrap
  [2, 1, 'required', 'adopted'], // Tell and show
  [3, 2, 'optional', 'draft'],
  [4, 2, 'optional', 'draft'],
  [5, 2, 'optional', 'draft'],
  [6, 3, 'optional', 'draft'], // Context and tools
  [7, 3, 'optional', 'draft'],
  [8, 3, 'optional', 'adopted'],
  [9, 1, 'required', 'adopted'], // Check
  [10, 1, 'required', 'adopted'],
  [11, 2, 'optional', 'draft'],
  [12, 2, 'optional', 'draft'],
  [13, 2, 'optional', 'draft'],
  [14, 2, 'optional', 'draft'],
  [15, 2, 'optional', 'adopted'],
  [16, 1, 'required', 'draft'], // Block — the BP-0021 analogue
  [17, 2, 'optional', 'draft'],
  [18, 2, 'optional', 'draft'],
  [19, 2, 'optional', 'draft'],
  [20, 3, 'optional', 'draft'], // Long work
  [21, 3, 'optional', 'adopted'],
  [22, 4, 'optional', 'draft'], // Review
  [23, 4, 'optional', 'draft'],
  [24, 4, 'optional', 'draft'], // Improve
  [25, 4, 'optional', 'adopted'],
];
const SLOTS: Array<[slot: string, ns: number[]]> = [
  ['Bootstrap', [1]],
  ['Tell and show', [2, 3, 4, 5]],
  ['Context and tools', [6, 7, 8]],
  ['Check', [9, 10, 11, 12, 13, 14, 15]],
  ['Block', [16, 17, 18, 19]],
  ['Long work', [20, 21]],
  ['Review', [22, 23]],
  ['Improve', [24, 25]],
];
const mid = (n: number) => `BP-92${String(n).padStart(2, '0')}`;
const REQUIRED = [2, 9, 10, 16].map(mid);
const BP = 'BP-9200';

const composesOf = (overrides: Partial<Record<number, { phase?: number; need?: 'required' | 'optional' }>> = {}) =>
  SLOTS.map(([slot, ns]) => ({
    slot,
    members: ns.map((n) => {
      const [, phase, need] = MEMBERS.find(([m]) => m === n)!;
      const o = overrides[n] ?? {};
      return { id: mid(n), phase: o.phase ?? phase, need: o.need ?? need, why: `fixture member ${n}` };
    }),
  }));

const fixtureRepo = (extra: PracticeSpec[] = [], version = '1.0.0'): PracticeSpec[] => [
  ...MEMBERS.map(([n, , , status]): PracticeSpec => ({ id: mid(n), version: '1.0.0', status, domain: 'D.SWE.CLI' })),
  { id: BP, version, type: 'blueprint', domain: 'D.AGT.WF', status: 'draft', composes: composesOf() },
  ...extra,
];

const planOf = async (repo: Repo, body: string, opts: Partial<PlanLockOptions> = {}) => {
  // A full manifest (a writer output starts with its comment line, a hand-built one with schema)
  // passes through; a bare body gets the header every manifest needs.
  const manifestRaw = /^(#|schema = 1)/.test(body) ? body : `schema = 1\ncatalog = "${repo.catalogUrl}"\n${body}`;
  const manifest = parseManifest(manifestRaw);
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

const selectBlueprints = (more: string, channel = 'include-draft') =>
  `channel = "${channel}"\n\n[select]\ndomains = ["D.AGT.WF"]\nblueprints = ["${BP}"]\n${more}`;

describe('the BP-0195 table rows (#406, fixture copy of its member list)', () => {
  test('adopted channel, defaults: the required draft member is an error that suggests select.include first', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const raw = `schema = 1\ncatalog = "${repo.catalogUrl}"\n${selectBlueprints('', 'adopted')}`;
      try {
        await planOf(repo, raw);
        throw new Error('expected a ConfigError');
      } catch (e) {
        expect(e).toBeInstanceOf(ConfigError);
        const msg = (e as Error).message;
        expect(msg).toContain(mid(16));
        expect(msg).toContain(`add "${mid(16)}" to select.include`);
        expect(msg.indexOf('select.include')).toBeLessThan(msg.indexOf('include-draft'));
      }
    } finally { repo.cleanup(); }
  });

  test('adopted channel, blueprints and include of the draft member: locks the blueprint and its four required members', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(`include = ["${mid(16)}"]\n`, 'adopted'));
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, ...[...REQUIRED].sort()]);
      expect(plan.lock.practices[mid(16)].status).toBe('draft'); // installed by the explicit include
    } finally { repo.cleanup(); }
  });

  test('include-draft, defaults: the blueprint and its four required members', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(''));
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, ...[...REQUIRED].sort()]);
      expect(plan.lock.practices[mid(2)].selected_by).toEqual(['blueprint:BP-9200']);
      expect(plan.lock.practices[BP].selected_by).toEqual(['explicit', 'domain:D.AGT.WF']);
    } finally { repo.cleanup(); }
  });

  test('include-draft, optional = true, stop at phase 1: adds the optional phase-1 member', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(`\n[blueprint."${BP}"]\noptional = true\n`));
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, mid(1), ...[...REQUIRED].sort()]);
    } finally { repo.cleanup(); }
  });

  test('include-draft, phase = 2, defaults: the same four members (no required member above phase 1)', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(`\n[blueprint."${BP}"]\nphase = 2\n`));
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, ...[...REQUIRED].sort()]);
    } finally { repo.cleanup(); }
  });

  test('include-draft, optional = true, phase = 4: all 25 members', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(`\n[blueprint."${BP}"]\nphase = 4\noptional = true\n`));
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, ...MEMBERS.map(([n]) => mid(n)).sort()]);
    } finally { repo.cleanup(); }
  });
});

describe('the design decisions (#406)', () => {
  test('two blueprints that share a member with different needs: required admits it, and selected_by names only the admitting blueprint', async () => {
    const second: PracticeSpec = {
      id: 'BP-9230', version: '1.0.0', type: 'blueprint', domain: 'D.AGT.WF', status: 'draft',
      composes: [{ slot: 'Check', members: [{ id: mid(1), phase: 1, need: 'required', why: 'required here' }] }],
    };
    const repo = makeRepo(fixtureRepo([second]));
    try {
      const raw = `channel = "include-draft"\n\n[select]\ndomains = ["D.AGT.WF"]\nblueprints = ["${BP}", "BP-9230"]\n`;
      const plan = await planOf(repo, raw);
      expect(plan.lock.practices[mid(1)].selected_by).toEqual(['blueprint:BP-9230']);
      expect(plan.lock.practices[mid(3)]).toBeUndefined(); // optional in BP-9200 at phase 2, not asked for
    } finally { repo.cleanup(); }
  });

  test('a member also selected by include keeps both reasons', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(`include = ["${mid(2)}"]\n`));
      expect(plan.lock.practices[mid(2)].selected_by).toEqual(['explicit', 'blueprint:BP-9200']);
    } finally { repo.cleanup(); }
  });

  test('a member excluded by the manifest: the rest install and one line names it and the reason', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const raw = selectBlueprints(
        `exclude = ["${mid(9)}"]\n\n[practice."${mid(9)}"]\nmode = "off"\nreason = "not wanted in this repository"\n`,
      );
      const plan = await planOf(repo, raw);
      expect(plan.lock.practices[mid(9)]).toBeUndefined();
      expect(Object.keys(plan.lock.practices).sort()).toEqual([BP, mid(10), mid(16), mid(2)].sort());
      const line = plan.warnings.find((w) => w.includes('excluded by the manifest'));
      expect(line).toContain(`blueprint ${BP}: required member ${mid(9)} is excluded by the manifest: not wanted in this repository`);
    } finally { repo.cleanup(); }
  });

  test('a member left out by the phase stop or the optional switch is not missing and warns nothing', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const plan = await planOf(repo, selectBlueprints(''));
      expect(plan.warnings.filter((w) => w.includes('missing from the lock'))).toEqual([]);
    } finally { repo.cleanup(); }
  });
});

describe('the lock when a blueprint version changes (#406 point 7)', () => {
  // v2 of the blueprint: member 2 becomes optional, member 9 is removed, member 3 becomes required at phase 1.
  const v2 = (version: string): PracticeSpec[] => [
    ...MEMBERS.map(([n, , , status]): PracticeSpec => ({ id: mid(n), version: '1.0.0', status, domain: 'D.SWE.CLI' })),
    { id: BP, version, type: 'blueprint', domain: 'D.AGT.WF', status: 'draft', composes: composesOf({ 2: { need: 'optional' }, 3: { phase: 1, need: 'required' } })
      .map((s) => (s.slot === 'Check' ? { ...s, members: s.members.filter((m) => m.id !== mid(9)) } : s)) },
  ];

  test('held at an older version: the members come from the held version, and nothing is added or removed', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const m = manifestFor(repo, selectBlueprints(''));
      await lockRepo(repo, m.manifest, m.manifestRaw);
      updateRepo(repo, v2('1.1.0'));
      const plan = await planOf(repo, selectBlueprints(''));
      expect(plan.lock.practices[BP].version).toBe('1.0.0'); // held
      expect(plan.lock.practices[mid(2)].selected_by).toEqual(['blueprint:BP-9200']); // still required in the held list
      expect(plan.lock.practices[mid(3)]).toBeUndefined(); // not in the held list
      expect(plan.removed).toEqual([]);
    } finally { repo.cleanup(); }
  });

  test('upgraded: a member that becomes optional is listed under removed, and a new required member is added', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const m = manifestFor(repo, selectBlueprints(''));
      await lockRepo(repo, m.manifest, m.manifestRaw);
      updateRepo(repo, v2('1.1.0'));
      const plan = await planOf(repo, selectBlueprints(''), { upgrade: true });
      expect(plan.lock.practices[BP].version).toBe('1.1.0');
      expect(plan.lock.practices[mid(2)]).toBeUndefined();
      expect(plan.removed).toContain(mid(2));
      expect(plan.added).toContain(mid(3));
      expect(plan.lock.practices[mid(9)]).toBeUndefined(); // removed by the new version
      expect(plan.removed).toContain(mid(9));
    } finally { repo.cleanup(); }
  });

  test('upgraded with optional = true: the member that became optional stays', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const m = manifestFor(repo, selectBlueprints(''));
      await lockRepo(repo, m.manifest, m.manifestRaw);
      updateRepo(repo, v2('1.1.0'));
      const raw = selectBlueprints(`\n[blueprint."${BP}"]\noptional = true\n`);
      const plan = await planOf(repo, raw, { upgrade: true });
      expect(plan.lock.practices[mid(2)].selected_by).toEqual(['blueprint:BP-9200']);
      expect(plan.removed).toContain(mid(9)); // still removed by the new version
    } finally { repo.cleanup(); }
  });

  test('a held blueprint whose vendored page cannot be parsed is an error, and nothing is written', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const m = manifestFor(repo, selectBlueprints(''));
      await lockRepo(repo, m.manifest, m.manifestRaw);
      updateRepo(repo, v2('1.1.0'));
      // Corrupt the vendored page of the held blueprint and record its (matching) hash in the lock,
      // so pass 1 verifies the bytes but the expansion cannot parse a member list from them.
      const garbage = 'not a practice page';
      const vendored = join(repo.root, '.agentpractices', `${BP}@1.0.0.md`);
      writeFileSync(vendored, garbage);
      const lockPath = join(repo.root, 'agentpractices.lock.json');
      const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
      lock.practices[BP].file_sha256 = sha256Hex(garbage);
      writeFileSync(lockPath, JSON.stringify(lock));
      const before = readFileSync(lockPath, 'utf8');

      await expect(planOf(repo, selectBlueprints(''))).rejects.toThrow();
      expect(readFileSync(lockPath, 'utf8')).toBe(before); // nothing was written
      expect(existsSync(join(repo.root, '.agentpractices', `${mid(2)}@1.0.0.md`))).toBe(true); // untouched
    } finally { repo.cleanup(); }
  });
});

describe('deprecated members (#406 point 6)', () => {
  const withDeprecated = (superseded_by: string | null): PracticeSpec[] => [
    { id: mid(2), version: '1.0.0', status: 'adopted', domain: 'D.SWE.CLI' },
    { id: mid(3), version: '1.0.0', status: 'deprecated', domain: 'D.SWE.CLI', superseded_by },
    ...(superseded_by ? [{ id: superseded_by, version: '1.0.0', status: 'adopted', domain: 'D.SWE.CLI' } as PracticeSpec] : []),
    {
      id: BP, version: '1.0.0', type: 'blueprint', domain: 'D.AGT.WF', status: 'draft',
      composes: [{ slot: 'Check', members: [
        { id: mid(2), phase: 1, need: 'required', why: 'live member' },
        { id: mid(3), phase: 1, need: 'required', why: 'deprecated member' },
      ] }],
    },
  ];

  test('a deprecated member with a successor: the successor locks and carries the blueprint reason', async () => {
    const repo = makeRepo(withDeprecated('BP-9206'));
    try {
      const plan = await planOf(repo, selectBlueprints(''));
      expect(plan.lock.practices[mid(3)]).toBeUndefined();
      expect(plan.lock.practices['BP-9206'].selected_by).toEqual([`blueprint:${BP}`]);
    } finally { repo.cleanup(); }
  });

  test('a deprecated member with no successor is an error', async () => {
    const repo = makeRepo(withDeprecated(null));
    try {
      await expect(planOf(repo, selectBlueprints(''))).rejects.toThrow(/deprecated with no successor/);
    } finally { repo.cleanup(); }
  });
});

describe('determinism (#406)', () => {
  test('the same manifest and held versions give the same lock from an empty start and from an existing lock', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      const raw = selectBlueprints('');
      const m = manifestFor(repo, raw);
      await lockRepo(repo, m.manifest, m.manifestRaw);
      const first = readFileSync(join(repo.root, 'agentpractices.lock.json'), 'utf8');

      // From an empty start: wipe the lock and the vendored files, lock the same manifest again.
      rmSync(join(repo.root, 'agentpractices.lock.json'));
      rmSync(join(repo.root, '.agentpractices'), { recursive: true, force: true });
      await lockRepo(repo, m.manifest, m.manifestRaw);
      expect(readFileSync(join(repo.root, 'agentpractices.lock.json'), 'utf8')).toBe(first);

      // From the existing lock: a plain re-lock writes the same bytes again. The plan is fed the
      // same canonical manifest string the lock records, as `lock` does with the file on disk.
      await lockRepo(repo, m.manifest, m.manifestRaw);
      expect(readFileSync(join(repo.root, 'agentpractices.lock.json'), 'utf8')).toBe(first);
      const again = await planOf(repo, m.manifestRaw);
      expect(again.changed).toBe(false);
    } finally { repo.cleanup(); }
  });
});

describe('rejected manifests (#406)', () => {
  const base = (select: string, extra = '') =>
    `schema = 1\ncatalog = "https://example.test/catalog.json"\nchannel = "include-draft"\n\n[select]\n${select}\n${extra}`;

  test('a blueprint table for an ID not in select.blueprints', () => {
    expect(() => parseManifest(base('domains = []', '\n[blueprint."BP-9200"]\nphase = 1\n'))).toThrow(/not in select.blueprints/);
  });

  test('a phase that is not a whole number of 1 or more', () => {
    for (const bad of ['0', '-1', '1.5', '"x"']) {
      expect(() => parseManifest(base(`blueprints = ["BP-9200"]`, `\n[blueprint."BP-9200"]\nphase = ${bad}\n`))).toThrow(ConfigError);
    }
  });

  test('an unknown key in the blueprint table', () => {
    expect(() => parseManifest(base('blueprints = ["BP-9200"]', '\n[blueprint."BP-9200"]\nfoo = 1\n'))).toThrow(/unknown key foo/);
  });

  test('a blueprint that is also excluded', () => {
    expect(() => parseManifest(base(
      'blueprints = ["BP-9200"]\nexclude = ["BP-9200"]',
      '\n[practice."BP-9200"]\nmode = "off"\nreason = "x"\n',
    ))).toThrow(/select.blueprints and select.exclude both name BP-9200/);
  });

  test('a blueprint whose practice table is mode "off"', () => {
    expect(() => parseManifest(base(
      'blueprints = ["BP-9200"]',
      '\n[practice."BP-9200"]\nmode = "off"\nreason = "x"\n',
    ))).toThrow(/mode = "off"/);
  });

  test('an unknown ID in select.blueprints', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      await expect(planOf(repo, selectBlueprints('').replace(`"${BP}"`, '"BP-9999"'))).rejects.toThrow(/BP-9999 is not in the catalogue/);
    } finally { repo.cleanup(); }
  });

  test('an ID in select.blueprints that is not a blueprint', async () => {
    const repo = makeRepo(fixtureRepo());
    try {
      await expect(planOf(repo, selectBlueprints('').replace(`blueprints = ["${BP}"]`, `blueprints = ["${mid(2)}"]`)))
        .rejects.toThrow(/is not a blueprint/);
    } finally { repo.cleanup(); }
  });
});
