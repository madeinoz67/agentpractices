// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { IntegrityError } from '../src/lib/errors';
import { practiceFromMarkdown } from '../src/lib/frontmatter';

const SNAP = join(import.meta.dir, 'fixtures/snapshot/md');

test('parses a real snapshot file', () => {
  const file = readdirSync(SNAP)[0];
  const p = practiceFromMarkdown(readFileSync(join(SNAP, file), 'utf8'));
  expect(p.id).toMatch(/^BP-\d{4}$/);
  expect(p.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(Array.isArray(p.roles)).toBe(true);
  expect(Array.isArray(p.stage)).toBe(true);
  expect(Array.isArray(p.sources)).toBe(true);
});

test('missing frontmatter is an integrity error', () => {
  expect(() => practiceFromMarkdown('# no frontmatter\n')).toThrow(IntegrityError);
});

test('a bad id is an integrity error', () => {
  expect(() => practiceFromMarkdown('---\nid: BP-12\nversion: 1.0.0\n---\n')).toThrow(IntegrityError);
});

test('a non-semver version is an integrity error', () => {
  expect(() => practiceFromMarkdown('---\nid: BP-0012\nversion: 1\n---\n')).toThrow(IntegrityError);
});

test('a body containing --- after the frontmatter is preserved', () => {
  const p = practiceFromMarkdown('---\nid: BP-0012\nversion: 1.0.0\n---\nbody\n---\nmore\n');
  expect(p.body).toContain('---');
});

test('parses composes on a blueprint page (#399)', () => {
  const p = practiceFromMarkdown(
    '---\nid: BP-0012\nversion: 1.0.0\ntype: blueprint\ncomposes:\n' +
    '  - slot: check\n    members:\n      - { id: BP-0002, phase: 1, need: required, why: "the controller decides done" }\n' +
    '---\n## Rules\n\n1. **MUST** hold the seams.\n',
  );
  expect(p.composes).toEqual([
    { slot: 'check', members: [{ id: 'BP-0002', phase: 1, need: 'required', why: 'the controller decides done' }] },
  ]);
});

test('composes is undefined when the page has none', () => {
  const p = practiceFromMarkdown('---\nid: BP-0012\nversion: 1.0.0\n---\nbody\n');
  expect(p.composes).toBeUndefined();
});
