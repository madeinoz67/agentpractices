#!/usr/bin/env bun
// author: Stephen Eaton
import { resolve } from 'node:path';
import { COMMANDS, parseArgv, type ParsedArgv } from './lib/args';
import { runAdd } from './lib/commands/add';
import { runCheck } from './lib/commands/check';
import { runInit } from './lib/commands/init';
import { runLock } from './lib/commands/lock';
import { runRemove } from './lib/commands/remove';
import { runSync } from './lib/commands/sync';
import { CliError, UsageError } from './lib/errors';
import { writeError, writeLine } from './lib/output';
import { VERSION } from './version';

const DOCS = 'https://agentpractices.dev/';

const HELP = `agentpractices ${VERSION} — pin the agentpractices.dev practices that govern a repository

Usage:
  agentpractices <command> [flags]

Commands:
  init      Create the manifest, lock and vendored practices
  add       Add practices or selection filters
  remove    Remove a practice
  lock      Resolve the manifest into the lock
  sync      Make .agentpractices/ match the lock
  check     Validate the lock, bindings, waivers and integrity

Flags:
  --json              machine-readable output
  -q, --quiet         suppress non-essential output
  --dry-run           report the plan, write nothing
  --timeout <ms>      network timeout (default 30000)
  --root <dir>        repository root (default: current directory)
  --catalog <url>     catalogue URL for init (default: https://agentpractices.dev/catalog.json)
  -h, --help          show this help
  --version           show the version

Exit codes:
  0 success, 1 config/failure, 2 stale or usage, 3 integrity

Docs: ${DOCS}`;

const SHORT = `Usage: agentpractices <command> [flags]
Commands: ${COMMANDS.join(', ')}
Run agentpractices --help for details.`;

/** The closest command name, for an unknown command; the caller never runs it. */
export function nearestCommand(input: string, names: string[] = COMMANDS): string | null {
  const distance = (a: string, b: string): number => {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  };
  let best: { name: string; d: number } | null = null;
  for (const name of names) {
    const d = distance(input, name);
    if (!best || d < best.d) best = { name, d };
  }
  return best?.name ?? null;
}

export async function main(argv: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgv(argv);
  } catch (err) {
    if (err instanceof CliError) {
      writeError(err, false);
      return err.exitCode;
    }
    throw err;
  }

  const { globals } = parsed;
  if (globals.version) {
    writeLine(VERSION);
    return 0;
  }
  if (globals.help) {
    writeLine(HELP);
    return 0;
  }
  if (!parsed.command) {
    writeError(new UsageError(SHORT), globals.json);
    return 2;
  }
  if (!COMMANDS.includes(parsed.command)) {
    const guess = nearestCommand(parsed.command);
    writeError(new UsageError(`unknown command ${parsed.command}. Did you mean ${guess}?`), globals.json);
    return 2;
  }

  const handlers: Record<string, (p: ParsedArgv) => Promise<number>> = {
    add: runAdd,
    check: runCheck,
    init: runInit,
    lock: runLock,
    remove: runRemove,
    sync: runSync,
  };
  const handler = handlers[parsed.command];
  if (!handler) {
    writeError(new UsageError(`the ${parsed.command} command is not implemented in this build`), globals.json);
    return 2;
  }
  try {
    return await handler(parsed);
  } catch (err) {
    if (err instanceof CliError) {
      writeError(err, globals.json);
      return err.exitCode;
    }
    throw err;
  }
}

/** `bun src/cli.ts` has the script at argv[1]; a compiled binary does not. */
function cliArgs(): string[] {
  const raw = Bun.argv.slice(1);
  if (raw.length && resolve(raw[0]) === Bun.main) return raw.slice(1);
  return raw;
}

if (import.meta.main) {
  const args = cliArgs();
  try {
    process.exit(await main(args));
  } catch (err) {
    const json = args.includes('--json');
    if (err instanceof CliError) {
      writeError(err, json);
      process.exit(err.exitCode);
    }
    const message = (err as Error).message;
    process.stderr.write(
      json
        ? JSON.stringify({ error: { kind: 'internal', message, exitCode: 1 } }) + '\n'
        : `agentpractices: internal error: ${message}\n`,
    );
    process.exit(1);
  }
}
