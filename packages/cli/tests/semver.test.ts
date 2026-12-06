// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { compareSemver, parseSemver, semverLevel } from '../src/lib/semver';

test('numeric comparison, not lexical', () => {
  expect(compareSemver('1.9.0', '1.10.0')).toBeLessThan(0);
  expect(compareSemver('1.10.0', '1.9.0')).toBeGreaterThan(0);
});

test('patch, minor and major levels', () => {
  expect(semverLevel('1.0.0', '1.0.1')).toBe('patch');
  expect(semverLevel('1.0.0', '1.1.0')).toBe('minor');
  expect(semverLevel('1.0.0', '2.0.0')).toBe('major');
  expect(semverLevel('1.0.0', '1.0.0')).toBe('none');
});

test('a newer locked version is older', () => {
  expect(semverLevel('1.2.0', '1.1.9')).toBe('older');
});

test('invalid semver is null', () => {
  expect(parseSemver('1.0')).toBeNull();
});
