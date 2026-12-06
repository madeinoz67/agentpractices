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
