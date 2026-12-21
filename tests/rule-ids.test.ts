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
