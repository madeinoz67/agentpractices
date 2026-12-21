// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { loadPractices, type Practice } from '../scripts/lib/practices';
import { buildRulesIndex, rulesIndexIssues, rulesSchema } from '../scripts/lib/rules-index';
import { contentHash } from '../scripts/lib/version-guard';

const BASE = 'https://agentpractices.dev/';
const opts = { baseUrl: BASE, generated: '2026-12-21T00:00:00Z' };
const ps = loadPractices('tests/fixtures/docs');

/** A small JSON Schema check covering the keywords rules.schema.json uses. */
function validate(schema: any, v: any, path = '$'): string[] {
  const errs: string[] = [];
  const t = schema.type;
  if (t === 'object' && (typeof v !== 'object' || v === null || Array.isArray(v))) return [`${path}: not an object`];
  if (t === 'array' && !Array.isArray(v)) return [`${path}: not an array`];
  if (t === 'string' && typeof v !== 'string') return [`${path}: not a string`];
  if (t === 'integer' && !Number.isInteger(v)) return [`${path}: not an integer`];
  if ('const' in schema && v !== schema.const) errs.push(`${path}: not ${schema.const}`);
  if (schema.enum && !schema.enum.includes(v)) errs.push(`${path}: ${v} not in enum`);
  if (schema.pattern && !new RegExp(schema.pattern).test(v)) errs.push(`${path}: ${v} does not match ${schema.pattern}`);
  if (schema.minimum !== undefined && v < schema.minimum) errs.push(`${path}: below minimum`);
  if (schema.minLength !== undefined && v.length < schema.minLength) errs.push(`${path}: too short`);
  if (schema.minItems !== undefined && v.length < schema.minItems) errs.push(`${path}: too few items`);
  if (t === 'object') {
    for (const k of schema.required ?? []) if (!(k in v)) errs.push(`${path}: missing ${k}`);
    for (const [k, val] of Object.entries(v)) {
      if (schema.properties?.[k]) errs.push(...validate(schema.properties[k], val, `${path}.${k}`));
      else if (schema.additionalProperties === false) errs.push(`${path}: unexpected ${k}`);
    }
  }
  if (t === 'array') v.forEach((x: any, i: number) => errs.push(...validate(schema.items, x, `${path}[${i}]`)));
  return errs;
}

const withBody = (p: Practice, body: string, rule_ids?: string[]): Practice =>
  ({ ...p, body, rule_ids: rule_ids ?? Array.from({ length: (body.match(/^\d+\. /gm) ?? []).length }, (_, i) => `R${i + 1}`) });
const rulesOf = (p: Practice) => buildRulesIndex([p], opts).practices[0].rules;

describe('buildRulesIndex', () => {
  const idx = buildRulesIndex(ps, opts);
  test('validates against its own schema', () => expect(validate(rulesSchema(BASE), idx)).toEqual([]));
  test('carries the same content_hash as the catalogue', () => expect(idx.practices[0].content_hash).toBe(contentHash(ps[0])));
  test('counts practices and rules', () => {
    expect(idx.count).toBe(ps.length);
    expect(idx.rule_count).toBe(idx.practices.reduce((a, p) => a + p.rules.length, 0));
  });
  test('rule reference names the version', () => expect(idx.practices[0].rules[0].ref).toBe(`${ps[0].id}@${ps[0].version} r1`));

  // Acceptance tests from #331 that phase 1 can meet.
  test('inserting a rule above keeps the existing rule\'s digest and shows the move', () => {
    const before = rulesOf(withBody(ps[0], '## Rules\n\n1. **MUST** keep the rule.\n'));
    const after = rulesOf(withBody(ps[0], '## Rules\n\n1. **MAY** a new rule.\n2. **MUST** keep the rule.\n', ['R2', 'R1']));
    expect(after[1].digest).toBe(before[0].digest);
    expect(after[1].n).toBe(2);
    // The ID and its anchor do not move with the position.
    expect(after[1].id).toBe(before[0].id);
    expect(after[1].anchor).toBe(before[0].anchor);
    expect(after[0].id).toBe(`${ps[0].id}.R2`);
  });
  test('changing MUST to SHOULD changes the digest', () => {
    const a = rulesOf(withBody(ps[0], '## Rules\n\n1. **MUST** keep the rule.\n'));
    const b = rulesOf(withBody(ps[0], '## Rules\n\n1. **SHOULD** keep the rule.\n'));
    expect(b[0].digest).not.toBe(a[0].digest);
    expect(b[0].modality).toBe('SHOULD');
  });
  test('a page with malformed rules fails the build and names the practice', () =>
    expect(() => buildRulesIndex([withBody(ps[0], '## Rules\n\n- **MUST** a.\n')], opts)).toThrow(ps[0].id));
});

test('the whole corpus indexes and validates', () => {
  const idx = buildRulesIndex(loadPractices('src/content/docs'), opts);
  expect(validate(rulesSchema(BASE), idx)).toEqual([]);
  expect(idx.rule_count).toBeGreaterThan(idx.count);
});

describe('rulesIndexIssues', () => {
  const idx = buildRulesIndex(ps, opts);
  const cat = { practices: idx.practices.map(({ id, version, content_hash }) => ({ id, version, content_hash })) };
  const schema = rulesSchema(BASE);
  const clone = () => JSON.parse(JSON.stringify(idx));
  test('a consistent index passes', () => expect(rulesIndexIssues(cat, idx, schema)).toEqual([]));
  test('a stale version with the same count fails', () => {
    const s = clone(); s.practices[0].version = '0.0.1';
    expect(rulesIndexIssues(cat, s, schema).join()).toContain('catalog.json says');
  });
  test('a changed content_hash fails', () => {
    const s = clone(); s.practices[0].content_hash = 'sha256:' + '0'.repeat(64);
    expect(rulesIndexIssues(cat, s, schema).join()).toContain('content_hash differs');
  });
  test('a swapped practice ID fails both ways', () => {
    const s = clone(); s.practices[0].id = 'BP-9999';
    const out = rulesIndexIssues(cat, s, schema).join();
    expect(out).toContain(`missing ${idx.practices[0].id}`);
    expect(out).toContain('BP-9999, which catalog.json does not');
  });
  test('a wrong rule_count fails', () => {
    const s = clone(); s.rule_count += 1;
    expect(rulesIndexIssues(cat, s, schema).join()).toContain('rule_count');
  });
  test('a missing schema fails', () => expect(rulesIndexIssues(cat, idx, null).join()).toContain('rules.schema.json'));
});

describe('rule IDs in the index (#331 phase 2)', () => {
  const split: Practice = {
    ...withBody(ps[0], '## Rules\n\n1. **MUST** keep data in Australia.\n2. **MUST** log each transfer.\n', ['R2', 'R3']),
    version: '2.0.0',
    retired_rules: [{ id: 'R1', retired_in: '2.0.0', reason: 'split', successors: ['R2', 'R3'] }],
  };
  const idx = buildRulesIndex([split], opts);
  const entry = idx.practices[0];
  test('a split rule\'s historical reference resolves to its retired record and both successors', () => {
    const old = entry.retired.find((r) => r.id === `${split.id}.R1`)!;
    expect(old.status).toBe('retired');
    expect(old.successors).toEqual([`${split.id}.R2`, `${split.id}.R3`]);
    for (const s of old.successors) expect(entry.rules.find((r) => r.id === s)?.status).toBe('active');
  });
  test('successors list the retired rule as a predecessor', () =>
    expect(entry.rules.map((r) => r.predecessors)).toEqual([[`${split.id}.R1`], [`${split.id}.R1`]]));
  test('anchors use the rule ID', () => expect(entry.rules[0].anchor).toBe(`${BASE}software-engineering/cli/sample/#R2`));
  test('validates against the schema', () => expect(validate(rulesSchema(BASE), idx)).toEqual([]));
  test('a rule_ids count that does not match the rules fails the build', () =>
    expect(() => buildRulesIndex([withBody(ps[0], '## Rules\n\n1. **MUST** a.\n', [])], opts)).toThrow('rule_ids'));
  test('a duplicate rule ID in a served index is reported', () => {
    const s = JSON.parse(JSON.stringify(idx)); s.practices[0].rules[1].id = s.practices[0].rules[0].id;
    const cat = { practices: [{ id: split.id, version: split.version, content_hash: entry.content_hash }] };
    expect(rulesIndexIssues(cat, s, rulesSchema(BASE)).join()).toContain('twice');
  });
});

test('a retired record publishes its amendments with full IDs and validates', () => {
  const q: Practice = {
    ...withBody(ps[0], '## Rules\n\n1. **MUST** a.\n2. **MUST** b.\n', ['R1', 'R2']),
    version: '2.0.1',
    retired_rules: [{ id: 'R3', retired_in: '2.0.0', reason: 'replaced', successors: ['R2'],
      amendments: [{ in: '2.0.1', note: 'R1 was a typo', previous: { reason: 'replaced', successors: ['R1'] } }] }],
  };
  const idx = buildRulesIndex([q], opts);
  expect(idx.practices[0].retired[0].amendments[0].previous.successors).toEqual([`${q.id}.R1`]);
  expect(validate(rulesSchema(BASE), idx)).toEqual([]);
});
