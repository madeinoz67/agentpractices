// author: Stephen Eaton
import { UsageError } from './errors';

export interface Globals {
  help: boolean;
  version: boolean;
  json: boolean;
  quiet: boolean;
  plain: boolean;
  dryRun: boolean;
  timeoutMs: number;
  root: string;
}

export interface ParsedArgv {
  globals: Globals;
  command?: string;
  positionals: string[];
  flags: Map<string, string[]>;
}

type FlagKind = 'bool' | 'value';

const GLOBAL_BOOL = new Map<string, keyof Globals>([
  ['-h', 'help'],
  ['--help', 'help'],
  ['--version', 'version'],
  ['--json', 'json'],
  ['-q', 'quiet'],
  ['--quiet', 'quiet'],
  ['--plain', 'plain'],
  ['--dry-run', 'dryRun'],
]);

const GLOBAL_VALUE = new Map<string, 'timeoutMs' | 'root'>([
  ['--timeout', 'timeoutMs'],
  ['--root', 'root'],
]);

/** Phase 1 commands and the command flags each one accepts. Global flags are stripped first. */
const COMMAND_FLAGS: Record<string, Record<string, FlagKind>> = {
  init: { agent: 'bool', pr: 'bool', catalog: 'value' },
  add: { mode: 'value', bind: 'value', domain: 'value', role: 'value', stage: 'value' },
  remove: { reason: 'value' },
  lock: { upgrade: 'bool', 'upgrade-practice': 'value', allow: 'value', locked: 'bool' },
  sync: { frozen: 'bool' },
  check: { locked: 'bool', frozen: 'bool' },
};

export const COMMANDS = Object.keys(COMMAND_FLAGS);

export function parseArgv(argv: string[]): ParsedArgv {
  const globals: Globals = {
    help: false,
    version: false,
    json: false,
    quiet: false,
    plain: false,
    dryRun: false,
    timeoutMs: 30_000,
    root: process.cwd(),
  };
  const rest: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const boolKey = GLOBAL_BOOL.get(token);
    if (boolKey) {
      (globals as unknown as Record<string, unknown>)[boolKey] = true;
      continue;
    }
    const valueKey = GLOBAL_VALUE.get(token);
    if (valueKey) {
      const value = argv[++i];
      if (value === undefined || value.startsWith('-')) throw new UsageError(`${token} needs a value`);
      if (valueKey === 'timeoutMs') {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1) throw new UsageError(`${token} needs a positive integer in milliseconds`);
        globals.timeoutMs = n;
      } else {
        globals.root = value;
      }
      continue;
    }
    rest.push(token);
  }

  const command = rest[0];
  const positionals: string[] = [];
  const flags = new Map<string, string[]>();
  if (!command) return { globals, positionals, flags };

  const spec = COMMAND_FLAGS[command];
  if (!spec) return { globals, command, positionals: rest.slice(1), flags };

  for (let i = 1; i < rest.length; i++) {
    const token = rest[i];
    if (!token.startsWith('-') || token === '-') {
      positionals.push(token);
      continue;
    }
    const name = token.startsWith('--') ? token.slice(2) : token.slice(1);
    const kind = spec[name];
    if (!kind) throw new UsageError(`unknown flag ${token} for ${command}`);
    if (kind === 'bool') {
      flags.set(name, [...(flags.get(name) ?? []), 'true']);
      continue;
    }
    const value = rest[++i];
    if (value === undefined || value.startsWith('-')) throw new UsageError(`${token} needs a value`);
    flags.set(name, [...(flags.get(name) ?? []), value]);
  }

  return { globals, command, positionals, flags };
}
