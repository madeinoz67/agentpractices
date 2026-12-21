// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { IntegrityError } from '../src/lib/errors';
import { parseRules } from '../src/lib/rules';

const md = (section: string) => `# Title\n\n## Rules\n\n${section}\n\n## When to apply\n\nAnywhere.\n`;

test('parses the five keyword forms', () => {
  const rules = parseRules(
    md('1. **MUST** a.\n2. **MUST NOT** b.\n3. **SHOULD** c.\n4. **SHOULD NOT** d.\n5. **MAY** e.'),
  );
  expect(rules).toEqual([
    { n: 1, keyword: 'MUST' },
    { n: 2, keyword: 'MUST' },
    { n: 3, keyword: 'SHOULD' },
    { n: 4, keyword: 'SHOULD' },
    { n: 5, keyword: 'MAY' },
  ]);
});

test('continuation lines and nested bullets do not create rules', () => {
  const rules = parseRules(md('1. **MUST** a.\n   continued text\n   - a nested point\n2. **SHOULD** b.'));
  expect(rules).toHaveLength(2);
});

test('missing Rules is an integrity error', () => {
  expect(() => parseRules('# Title\n\n## Examples\n\nx')).toThrow(IntegrityError);
});

test('non-sequential numbers fail', () => {
  expect(() => parseRules(md('1. **MUST** a.\n3. **MUST** b.'))).toThrow(IntegrityError);
});

test('duplicate numbers fail', () => {
  expect(() => parseRules(md('1. **MUST** a.\n1. **MUST** b.'))).toThrow(IntegrityError);
});

test('an unnumbered bold keyword fails', () => {
  expect(() => parseRules(md('- **MUST** a.'))).toThrow(IntegrityError);
});

test('a numbered line without a bold keyword fails', () => {
  expect(() => parseRules(md('1. do a thing'))).toThrow(IntegrityError);
});

import { normalizeRule, parseRuleTexts, ruleDigest } from '../src/lib/rules';

test('rule text keeps continuation lines and stops at a group heading or paragraph', () => {
  const rules = parseRuleTexts(
    md('### Group\n\n1. **MUST** a.\n   continued text\n   - a nested point\n\n### Next group\n\n2. **SHOULD NOT** b.\n\nA closing paragraph.'),
  );
  expect(rules.map((r) => [r.n, r.modality, r.text])).toEqual([
    [1, 'MUST', '**MUST** a.\n   continued text\n   - a nested point'],
    [2, 'SHOULD NOT', '**SHOULD NOT** b.'],
  ]);
  expect(rules[1].keyword).toBe('SHOULD');
});

test('the digest ignores reflow and the rule number, and is sha256 of the normalised text', () => {
  const a = parseRuleTexts(md('1. **MUST** keep   the\n   rule.'))[0];
  const b = parseRuleTexts(md('1. **MAY** x.\n2. **MUST** keep the rule.'))[1];
  expect(a.digest).toBe(b.digest);
  expect(normalizeRule(a.text)).toBe('**MUST** keep the rule.');
  const { createHash } = require('node:crypto');
  expect(a.digest).toBe('sha256:' + createHash('sha256').update('**MUST** keep the rule.').digest('hex'));
});

test('changing MUST to SHOULD changes the digest', () => {
  expect(ruleDigest('**MUST** keep the rule.')).not.toBe(ruleDigest('**SHOULD** keep the rule.'));
});

test('Unicode forms normalise to NFC before hashing', () => {
  expect(ruleDigest('**MUST** caf\u0065\u0301.')).toBe(ruleDigest('**MUST** caf\u00e9.'));
});

test('CRLF input parses the same as LF', () => {
  const lf = parseRuleTexts(md('1. **MUST** a.\n   b.'));
  const crlf = parseRuleTexts(md('1. **MUST** a.\n   b.').replace(/\n/g, '\r\n'));
  expect(crlf).toEqual(lf);
});

test('a lazy continuation line is part of the rule and of its digest (PR 344 review)', () => {
  const au = parseRuleTexts(md('1. **MUST** process data\nonly in Australia.'))[0];
  const any = parseRuleTexts(md('1. **MUST** process data\nin any region.'))[0];
  expect(au.text).toBe('**MUST** process data\nonly in Australia.');
  expect(any.digest).not.toBe(au.digest);
});

test('a paragraph after a blank line is not part of the last rule', () => {
  const r = parseRuleTexts(md('1. **MUST** a.\n\nA closing paragraph.'));
  expect(r[0].text).toBe('**MUST** a.');
});

test('a line indented short of the item content after a blank line is not part of the rule', () => {
  // CommonMark: "1. " sets a content indent of 3, so a 2-space line after a blank line leaves the item.
  const r = parseRuleTexts(md('1. **MUST** a.\n\n  b.'));
  expect(r[0].text).toBe('**MUST** a.');
});

test('a numbered line that CommonMark does not read as its own item fails', () => {
  // Inside a fenced block the line is code, so the line scan and the tree disagree.
  expect(() => parseRuleTexts(md('1. **MUST** a.\n\n```\n2. **MUST** b.\n```'))).toThrow(IntegrityError);
});
