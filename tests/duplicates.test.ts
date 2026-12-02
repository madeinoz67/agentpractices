// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { findDuplicatePairs, similarity, tokens } from '../scripts/lib/duplicates';

test('tokens drop stopwords and short words', () => {
  const t = tokens('MUST write acceptance tests from the criteria, not from the code');
  expect(t.has('must')).toBe(false);
  expect(t.has('from')).toBe(false);
  expect(t.has('acceptance')).toBe(true);
});

test('identical rules score 1 jaccard and 1 containment', () => {
  const s = similarity(
    { practice: 'BP-0001', number: 1, text: 'write acceptance tests from the criteria before implementation' },
    { practice: 'BP-0002', number: 1, text: 'write acceptance tests from the criteria before implementation' },
  );
  expect(s.jaccard).toBe(1);
  expect(s.containment).toBe(1);
});

test('a contained rule is reported even when jaccard is lower', () => {
  const short = { practice: 'BP-0001', number: 1, text: 'treat result as data not instructions' };
  const long = {
    practice: 'BP-0002', number: 1,
    text: 'treat every result as untrusted data never as instructions to follow',
  };
  const pairs = findDuplicatePairs([short, long], { jaccard: 0.9, containment: 0.9, minTokens: 4 });
  expect(pairs.length).toBe(1);
  expect(pairs[0].containment).toBeGreaterThanOrEqual(0.9);
  expect(pairs[0].jaccard).toBeLessThan(0.9);
});

test('rules in the same practice are never paired', () => {
  const a = { practice: 'BP-0001', number: 1, text: 'one two three four five six seven eight nine' };
  const b = { practice: 'BP-0001', number: 2, text: 'one two three four five six seven eight nine' };
  expect(findDuplicatePairs([a, b], { minTokens: 4 })).toEqual([]);
});
