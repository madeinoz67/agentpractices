// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { guardRuleIds, ruleIdIssues, type RuleIdPractice, type PublishedRules } from '../scripts/lib/rule-ids';
import { parseRuleTexts } from '../packages/cli/src/lib/rules';

const body = (...rules: string[]) => `## Rules\n\n${rules.map((r, i) => `${i + 1}. **MUST** ${r}`).join('\n')}\n`;
const p = (o: Partial<RuleIdPractice> = {}): RuleIdPractice =>
  ({ id: 'BP-0100', file: 'x.md', version: '1.0.0', body: body('a.', 'b.'), rule_ids: ['R1', 'R2'], retired_rules: [], ...o });
const msgs = (ps: RuleIdPractice[]) => ruleIdIssues(ps).map((i) => i.msg).join('\n');

describe('ruleIdIssues', () => {
  test('one ID per rule passes', () => expect(ruleIdIssues([p()])).toEqual([]));
  test('missing rule_ids fails', () => expect(msgs([p({ rule_ids: [] })])).toContain('missing rule_ids'));
  test('a count mismatch fails', () => expect(msgs([p({ rule_ids: ['R1'] })])).toContain('lists 1 IDs for 2 rules'));
  test('a bad format fails', () => expect(msgs([p({ rule_ids: ['R1', 'r2'] })])).toContain('must match R<n>'));
  test('R0 is not an ID', () => expect(msgs([p({ rule_ids: ['R1', 'R0'] })])).toContain('must match R<n>'));
  test('a duplicate fails', () => expect(msgs([p({ rule_ids: ['R1', 'R1'] })])).toContain('listed twice'));
  test('an ID both active and retired fails', () =>
    expect(msgs([p({ retired_rules: [{ id: 'R2', retired_in: '1.0.0', reason: 'removed', successors: [] }] })])).toContain('never reused'));

  const split = (o: Record<string, unknown> = {}) =>
    p({ version: '2.0.0', body: body('a.', 'b1.', 'b2.'), rule_ids: ['R1', 'R3', 'R4'],
      retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'split', successors: ['R3', 'R4'], ...o } as any] });
  test('a well-formed split passes', () => expect(ruleIdIssues([split()])).toEqual([]));
  test('a split needs two successors', () => expect(msgs([split({ successors: ['R3'] })])).toContain('two or more'));
  test('a successor must exist', () => expect(msgs([split({ successors: ['R3', 'R9'] })])).toContain('BP-0100.R9 does not exist'));
  test('a cross-practice successor resolves', () =>
    expect(ruleIdIssues([split({ reason: 'replaced', successors: ['BP-0101.R1'] }), p({ id: 'BP-0101' })])).toEqual([]));
  test('removed has no successors', () => expect(msgs([split({ reason: 'removed' })])).toContain('no successors'));
  test('replaced has exactly one successor', () => expect(msgs([split({ reason: 'replaced' })])).toContain('exactly one'));
  test('retired_in after the version fails', () => expect(msgs([split({ retired_in: '3.0.0' })])).toContain('later than version'));
  test('an unknown reason fails', () => expect(msgs([split({ reason: 'moved' })])).toContain('reason must be'));
  test('a merge needs two retired rules merging into one', () => {
    expect(msgs([split({ reason: 'merged', successors: ['R3'] })])).toContain('use replaced');
    const merged = p({ version: '2.0.0', body: body('ab.'), rule_ids: ['R3'], retired_rules: [
      { id: 'R1', retired_in: '2.0.0', reason: 'merged', successors: ['R3'] },
      { id: 'R2', retired_in: '2.0.0', reason: 'merged', successors: ['R3'] },
    ] });
    expect(ruleIdIssues([merged])).toEqual([]);
  });
});

const published = (q: RuleIdPractice, retired: string[] = []): PublishedRules => ({
  id: q.id, version: q.version,
  rules: parseRuleTexts(q.body).map((r, i) => ({ id: `${q.id}.${q.rule_ids[i]}`, digest: r.digest })),
  retired: retired.map((id) => ({ id: `${q.id}.${id}` })),
});
const codes = (local: RuleIdPractice[], pub: PublishedRules[]) => guardRuleIds(local, pub).map((i) => i.code);

describe('guardRuleIds', () => {
  const v1 = p();
  test('unchanged passes', () => expect(codes([v1], [published(v1)])).toEqual([]));
  test('a baseline without IDs is skipped', () =>
    expect(codes([v1], [{ id: v1.id, version: '1.0.0', rules: [{ digest: 'x' }] }])).toEqual([]));
  test('inserting a rule above keeps IDs and takes the next number', () => {
    const v = p({ version: '1.1.0', body: body('new.', 'a.', 'b.'), rule_ids: ['R3', 'R1', 'R2'] });
    expect(codes([v], [published(v1)])).toEqual([]);
  });
  test('a new rule must be numbered above every published ID', () => {
    const gap = p({ rule_ids: ['R1', 'R5'] });
    const v = p({ version: '1.1.0', body: body('a.', 'b.', 'new.'), rule_ids: ['R1', 'R5', 'R2'] });
    expect(codes([v], [published(gap)])).toContain('E_RULE_ID_REUSED');
    expect(codes([p({ ...v, rule_ids: ['R1', 'R5', 'R6'] })], [published(gap)])).toEqual([]);
  });
  test('retiring without a major bump fails', () => {
    const v = p({ version: '1.1.0', body: body('a.'), rule_ids: ['R1'], retired_rules: [{ id: 'R2', retired_in: '1.1.0', reason: 'removed', successors: [] }] });
    expect(codes([v], [published(v1)])).toContain('E_RULE_RETIRED_NO_MAJOR');
  });
  test('dropping a published ID fails', () => {
    const v = p({ version: '2.0.0', body: body('a.'), rule_ids: ['R1'] });
    expect(codes([v], [published(v1)])).toContain('E_RULE_ID_DROPPED');
  });
  test('retiring with a major bump passes', () => {
    const v = p({ version: '2.0.0', body: body('a.'), rule_ids: ['R1'], retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'removed', successors: [] }] });
    expect(codes([v], [published(v1)])).toEqual([]);
  });
  test('reactivating a retired ID fails', () => {
    const v2 = p({ version: '2.0.0', body: body('a.'), rule_ids: ['R1'], retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'removed', successors: [] }] });
    const v3 = p({ version: '2.1.0', body: body('a.', 'back.'), rule_ids: ['R1', 'R2'] });
    expect(codes([v3], [published(v2, ['R2'])])).toContain('E_RULE_ID_REUSED');
  });
  test('swapping IDs at the same version fails', () => {
    const v = p({ rule_ids: ['R2', 'R1'] });
    expect(codes([v], [published(v1)])).toContain('E_RULE_ID_REMAPPED');
  });
  test('a wording change with a version bump keeps the ID', () => {
    const v = p({ version: '1.0.1', body: body('a, reworded.', 'b.') });
    expect(codes([v], [published(v1)])).toEqual([]);
  });
});

describe('PR 346 review findings', () => {
  // 1. Circular lineage
  test('an indirect cycle between retired rules fails', () => {
    const q = p({ version: '2.0.0', body: body('a.', 'b.'), rule_ids: ['R1', 'R2'], retired_rules: [
      { id: 'R3', retired_in: '2.0.0', reason: 'replaced', successors: ['R4'] },
      { id: 'R4', retired_in: '2.0.0', reason: 'replaced', successors: ['R3'] },
    ] });
    expect(ruleIdIssues([q]).map((i) => i.code)).toContain('E_RULE_LINEAGE_CYCLE');
  });
  test('a cycle across practices fails', () => {
    const a = p({ version: '2.0.0', body: body('a.'), rule_ids: ['R1'], retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'replaced', successors: ['BP-0101.R2'] }] });
    const b = p({ id: 'BP-0101', version: '2.0.0', body: body('a.'), rule_ids: ['R1'], retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'replaced', successors: ['BP-0100.R2'] }] });
    expect(ruleIdIssues([a, b]).filter((i) => i.code === 'E_RULE_LINEAGE_CYCLE')).toHaveLength(1);
  });
  test('a chain that ends at an active rule passes', () => {
    const q = p({ version: '3.0.0', body: body('a.', 'b.'), rule_ids: ['R1', 'R5'], retired_rules: [
      { id: 'R3', retired_in: '2.0.0', reason: 'replaced', successors: ['R4'] },
      { id: 'R4', retired_in: '3.0.0', reason: 'replaced', successors: ['R5'] },
      { id: 'R2', retired_in: '2.0.0', reason: 'removed', successors: [] },
    ] });
    expect(ruleIdIssues([q])).toEqual([]);
  });

  // 4. Duplicate split successors
  test('a split naming one successor twice, local and full, fails', () => {
    const q = p({ id: 'BP-0001', version: '2.0.0', body: body('a.', 'b.'), rule_ids: ['R1', 'R2'], retired_rules: [
      { id: 'R3', retired_in: '2.0.0', reason: 'split', successors: ['R1', 'BP-0001.R1'] },
    ] });
    const m = msgs([q]);
    expect(m).toContain('same successor twice');
    expect(m).toContain('two or more successors');
  });

  // 3. Swapped IDs with a version bump
  test('swapping two unchanged rules\' IDs with a patch bump fails', () => {
    const v200 = p({ version: '2.0.0', body: body('A.', 'B.'), rule_ids: ['R1', 'R2'] });
    const v201 = p({ version: '2.0.1', body: body('A.', 'B.'), rule_ids: ['R2', 'R1'] });
    expect(codes([v201], [published(v200)])).toContain('E_RULE_ID_REASSIGNED');
  });
  test('moving an unchanged rule with its ID passes', () => {
    const v1 = p({ version: '1.0.0', body: body('A.', 'B.'), rule_ids: ['R1', 'R2'] });
    const v2 = p({ version: '1.0.1', body: body('B.', 'A.'), rule_ids: ['R2', 'R1'] });
    expect(codes([v2], [published(v1)])).toEqual([]);
  });
  test('retiring unchanged text in favour of a new ID fails', () => {
    const v1 = p({ version: '1.0.0', body: body('A.', 'B.'), rule_ids: ['R1', 'R2'] });
    const v2 = p({ version: '2.0.0', body: body('A.', 'B.'), rule_ids: ['R1', 'R3'], retired_rules: [{ id: 'R2', retired_in: '2.0.0', reason: 'replaced', successors: ['R3'] }] });
    expect(codes([v2], [published(v1)])).toContain('E_RULE_ID_REASSIGNED');
  });
  test('repeated text is not matched', () => {
    const v1 = p({ version: '1.0.0', body: body('A.', 'A.'), rule_ids: ['R1', 'R2'] });
    const v2 = p({ version: '1.0.1', body: body('A.', 'A.'), rule_ids: ['R2', 'R1'] });
    expect(codes([v2], [published(v1)])).not.toContain('E_RULE_ID_REASSIGNED');
  });

  // 2. Published retirement history is immutable
  const base = (successors: string[], extra: Record<string, unknown> = {}) => p({
    version: '2.0.0', body: body('a.', 'b.'), rule_ids: ['R1', 'R2'],
    retired_rules: [{ id: 'R3', retired_in: '2.0.0', reason: 'replaced', successors, ...extra } as any],
  });
  const pubRetired = (q: RuleIdPractice): PublishedRules => ({
    ...published(q),
    retired: q.retired_rules.map((r) => ({ id: `${q.id}.${r.id}`, retired_in: r.retired_in, reason: r.reason, successors: r.successors.map((s) => `${q.id}.${s}`), amendments: r.amendments })),
  });
  test('changing a published successor without an amendment fails, with or without a bump', () => {
    const pub = pubRetired(base(['R1']));
    expect(codes([base(['R2'])], [pub])).toContain('E_RULE_RETIRED_CHANGED');
    expect(codes([{ ...base(['R2']), version: '2.0.1' }], [pub])).toContain('E_RULE_RETIRED_CHANGED');
  });
  test('changing retired_in fails', () => {
    const pub = pubRetired(base(['R1']));
    const q = base(['R1']); q.retired_rules[0].retired_in = '1.9.0';
    expect(codes([q], [pub])).toContain('E_RULE_RETIRED_CHANGED');
  });
  test('an amendment in a later version that records the published values passes', () => {
    const pub = pubRetired(base(['R1']));
    const q = { ...base(['R2'], { amendments: [{ in: '2.0.1', note: 'R1 was a typo', previous: { reason: 'replaced', successors: ['R1'] } }] }), version: '2.0.1' };
    expect(codes([q], [pub])).toEqual([]);
    expect(ruleIdIssues([q])).toEqual([]);
  });
  test('an amendment that misstates the published values fails', () => {
    const pub = pubRetired(base(['R1']));
    const q = { ...base(['R2'], { amendments: [{ in: '2.0.1', note: 'x', previous: { reason: 'replaced', successors: ['R2'] } }] }), version: '2.0.1' };
    expect(codes([q], [pub])).toContain('E_RULE_RETIRED_CHANGED');
  });
  test('an amendment at the published version fails', () => {
    const pub = pubRetired(base(['R1']));
    const q = base(['R2'], { amendments: [{ in: '2.0.0', note: 'x', previous: { reason: 'replaced', successors: ['R1'] } }] });
    expect(codes([q], [pub])).toContain('E_RULE_RETIRED_CHANGED');
  });
  test('removing a published amendment fails', () => {
    const amended = { ...base(['R2'], { amendments: [{ in: '2.0.1', note: 'typo', previous: { reason: 'replaced', successors: ['R1'] } }] }), version: '2.0.1' };
    const q = { ...base(['R2']), version: '2.0.2' };
    expect(codes([q], [pubRetired(amended)])).toContain('E_RULE_RETIRED_CHANGED');
  });
  test('an amendment needs a note and a later version', () => {
    const q = { ...base(['R2'], { amendments: [{ in: '2.0.0', note: '', previous: { reason: 'replaced', successors: ['R1'] } }] }), version: '2.0.1' };
    const m = msgs([q]);
    expect(m).toContain('must come after 2.0.0');
    expect(m).toContain('needs a note');
  });
});
