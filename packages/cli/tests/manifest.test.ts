// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { manifestSha256, parseManifest, validateManifest, writeManifest } from '../src/lib/manifest';

const base = (extra = '') => `schema = 1\ncatalog = "https://agentpractices.dev/catalog.json"\n${extra}`;
const practice = (body: string) => base(`[practice."BP-0001"]\n${body}\n`);
const waiver = (body = 'practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"') =>
  base(`[[waiver]]\n${body}\n`);
const bad = (raw: string, re: RegExp) => expect(() => parseManifest(raw)).toThrow(re);

const SPEC = `
schema  = 1
catalog = "https://agentpractices.dev/catalog.json"
channel = "adopted"

[select]
domains = ["D.AGT.*", "D.SWE.CLI"]
roles   = ["orchestrator", "planner", "implementer", "reviewer"]
stage   = ["plan", "build", "verify"]
include = ["BP-0042"]
exclude = ["BP-0107"]

[update]
patch = "auto"
minor = "pr"
major = "manual"

[roles]
orchestrator = ["dispatcher"]
planner      = ["architect"]
implementer  = ["implementer"]
reviewer     = ["reviewer", "verifier"]

[practice."BP-0042"]
mode    = "enforce"
tighten = [4]
enforce = [
  { rule = 1, check = "ci:practices" },
  { rule = 2, check = "lint:cli-exit-codes" },
  { rule = 4, check = "reviewer" },
]

[practice."BP-0107"]
mode   = "off"
reason = "No network services in this repo"

[[waiver]]
practice    = "BP-0042"
rule        = 3
reason      = "Legacy exit code 2 kept for v1 compatibility"
expires     = "2027-03-31"
approved_by = "madeinoz67"
`;

describe('parseManifest', () => {
  test('parses the recorded spec example fixture', () => {
    const raw = readFileSync(join(import.meta.dir, 'fixtures/manifests/spec-example.toml'), 'utf8');
    const m = parseManifest(raw);
    expect(m.practice['BP-0042'].mode).toBe('enforce');
    expect(m.practice['BP-0107'].mode).toBe('off');
    expect(writeManifest(m)).toBe(writeManifest(parseManifest(writeManifest(m))));
  });

  test('parses the spec example', () => {
    const m = parseManifest(SPEC);
    expect(m.schema).toBe(1);
    expect(m.catalog).toBe('https://agentpractices.dev/catalog.json');
    expect(m.channel).toBe('adopted');
    expect(m.select.domains).toEqual(['D.AGT.*', 'D.SWE.CLI']);
    expect(m.select.stage).toEqual(['plan', 'build', 'verify']);
    expect(m.update).toEqual({ patch: 'auto', minor: 'pr', major: 'manual' });
    expect(m.roles.reviewer).toEqual(['reviewer', 'verifier']);
    expect(m.practice['BP-0042']).toEqual({
      mode: 'enforce',
      tighten: [4],
      enforce: [
        { rule: 1, check: 'ci:practices' },
        { rule: 2, check: 'lint:cli-exit-codes' },
        { rule: 4, check: 'reviewer' },
      ],
    });
    expect(m.practice['BP-0107']).toEqual({ mode: 'off', reason: 'No network services in this repo', tighten: [], enforce: [] });
    expect(m.waiver).toEqual([
      {
        practice: 'BP-0042',
        rule: 3,
        reason: 'Legacy exit code 2 kept for v1 compatibility',
        expires: '2027-03-31',
        approved_by: 'madeinoz67',
      },
    ]);
  });

  test('applies defaults', () => {
    const m = parseManifest(base(''));
    expect(m.channel).toBe('adopted');
    expect(m.select).toEqual({ domains: [], roles: [], stage: [], include: [], exclude: [], blueprints: [] });
    expect(m.blueprint).toEqual({});
    expect(m.update).toEqual({ patch: 'auto', minor: 'pr', major: 'manual' });
    expect(m.roles).toEqual({});
    expect(m.practice).toEqual({});
    expect(m.waiver).toEqual([]);
  });

  test('round-trips through the writer, byte-stable', () => {
    const m = parseManifest(SPEC);
    const out = writeManifest(m);
    const again = parseManifest(out);
    expect(again).toEqual(m);
    expect(writeManifest(again)).toBe(out);
  });

  test('quotes, backslashes and non-ASCII survive', () => {
    const reason = 'Quote " and \\ and café ✓';
    const m = parseManifest(practice(`mode = "off"\nreason = ${JSON.stringify(reason)}`));
    expect(parseManifest(writeManifest(m)).practice['BP-0001'].reason).toBe(reason);
  });

  test('manifestSha256 hashes the raw bytes', () => {
    const raw = base('');
    expect(manifestSha256(raw)).toMatch(/^[0-9a-f]{64}$/);
    expect(manifestSha256(raw)).not.toBe(manifestSha256(raw + '\n'));
  });
});

describe('validation', () => {
  test('schema and catalog', () => {
    bad('catalog = "https://agentpractices.dev/catalog.json"', /schema/);
    bad('schema = 2\ncatalog = "https://agentpractices.dev/catalog.json"', /schema/);
    bad('schema = 1', /catalog/);
    bad('schema = 1\ncatalog = "ftp://example.test/catalog.json"', /catalog/);
  });

  test('channel and update values', () => {
    bad(base('channel = "draft"'), /channel/);
    bad(base('[update]\npatch = "yes"'), /patch/);
    bad(base('[update]\nminor = "sometimes"'), /minor/);
    bad(base('[update]\nmajor = "never"'), /major/);
  });

  test('select arrays', () => {
    bad(base('[select]\nstage = ["ship"]'), /stage/);
    bad(base('[select]\ninclude = ["BP-12"]'), /include/);
    bad(base('[select]\nexclude = ["nope"]'), /exclude/);
    bad(base('[select]\ninclude = ["BP-0001", "BP-0001"]'), /include/);
    bad(base('[select]\ninclude = ["BP-0001"]\nexclude = ["BP-0001"]'), /include|exclude/);
  });

  test('practice config', () => {
    bad(practice('mode = "block"'), /mode/);
    bad(practice('mode = "off"'), /reason/);
    bad(practice('tighten = [0]'), /tighten/);
    bad(practice('tighten = [1, 1]'), /tighten/);
    bad(practice('enforce = [{ rule = 0, check = "reviewer" }]'), /rule/);
    bad(practice('enforce = [{ rule = 1, check = "pr" }]'), /check/);
    bad(practice('enforce = [{ rule = 1, check = "ci:" }]'), /check/);
  });

  test('an exclude entry needs an off table with a reason', () => {
    bad(base('[select]\nexclude = ["BP-0001"]'), /exclude/);
    bad(base('[select]\nexclude = ["BP-0001"]\n[practice."BP-0001"]\nmode = "enforce"'), /exclude/);
  });

  test('waivers', () => {
    bad(waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"'), /approved_by/);
    bad(waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-3-1"\napproved_by = "x"'), /expires/);
    bad(waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-02-30"\napproved_by = "x"'), /expires/);
    bad(
      base(
        '[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\n' +
          '[[waiver]]\npractice = "BP-0001"\nrule = 1\nreason = "y"\nexpires = "2027-04-30"\napproved_by = "y"',
      ),
      /waiver/,
    );
  });

  test('an unquoted date is rejected with a quote-the-date message', () => {
    bad(waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = 2027-03-31\napproved_by = "x"'), /quote the date/);
  });

  test('unknown keys at every level', () => {
    bad(base('bogus = 1'), /bogus/);
    bad(base('[select]\nbogus = 1'), /bogus/);
    bad(base('[update]\nbogus = "auto"'), /bogus/);
    bad(practice('bogus = 1'), /bogus/);
    bad(waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"\nbogus = 1'), /bogus/);
  });

  test('waiver dates must be future and at most 12 months away', () => {
    const raw = waiver('practice = "BP-0001"\nrule = 1\nreason = "x"\nexpires = "2027-03-31"\napproved_by = "x"');
    const m = parseManifest(raw);
    expect(() => validateManifest(m, { today: '2028-01-01' })).toThrow(/expired/);
    expect(() => validateManifest(m, { today: '2026-01-01' })).toThrow(/12 months/);
    expect(() => validateManifest(m, { today: '2026-03-31' })).not.toThrow();
  });
});
