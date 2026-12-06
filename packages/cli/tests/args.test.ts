// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { parseArgv } from '../src/lib/args';
import { UsageError } from '../src/lib/errors';

describe('global flags', () => {
  test('-h and --help anywhere set help', () => {
    expect(parseArgv(['-h']).globals.help).toBe(true);
    expect(parseArgv(['add', 'BP-0001', '--help']).globals.help).toBe(true);
  });

  test('global flags parse wherever they sit', () => {
    const p = parseArgv(['check', '--json', '-q', '--plain', '--timeout', '5000', '--root', '/tmp/x']);
    expect(p.command).toBe('check');
    expect(p.globals.json).toBe(true);
    expect(p.globals.quiet).toBe(true);
    expect(p.globals.plain).toBe(true);
    expect(p.globals.timeoutMs).toBe(5000);
    expect(p.globals.root).toBe('/tmp/x');
  });

  test('--timeout must be a positive integer', () => {
    expect(() => parseArgv(['check', '--timeout', 'soon'])).toThrow(UsageError);
    expect(() => parseArgv(['check', '--timeout', '0'])).toThrow(UsageError);
  });

  test('repeated --bind collects values', () => {
    const p = parseArgv(['add', 'BP-0001', '--bind', '1=ci:x', '--bind', '2=reviewer']);
    expect(p.flags.get('bind')).toEqual(['1=ci:x', '2=reviewer']);
  });

  test('an unknown flag is a usage error naming it', () => {
    expect(() => parseArgv(['check', '--bogus'])).toThrow(/--bogus/);
  });

  test('no command is undefined', () => {
    expect(parseArgv([]).command).toBeUndefined();
  });

  test('positionals and command flags', () => {
    const p = parseArgv(['add', 'BP-0001', 'BP-0002', '--mode', 'advise']);
    expect(p.positionals).toEqual(['BP-0001', 'BP-0002']);
    expect(p.flags.get('mode')).toEqual(['advise']);
  });

  test('a value flag without a value is a usage error', () => {
    expect(() => parseArgv(['add', '--mode'])).toThrow(/--mode/);
  });
});
