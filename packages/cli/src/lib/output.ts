// author: Stephen Eaton
import type { CliError } from './errors';

/** Data goes to stdout; diagnostics and errors go to stderr (BP-0001 rule 2). */
export function writeJson(value: unknown): void {
  process.stdout.write(JSON.stringify(value, null, 2) + '\n');
}

export function writeLine(text: string): void {
  process.stdout.write(text + '\n');
}

export function writeError(err: CliError, json = false): void {
  if (json) {
    process.stderr.write(JSON.stringify({ error: { kind: err.kind, message: err.message, exitCode: err.exitCode } }) + '\n');
    return;
  }
  process.stderr.write(`agentpractices: ${err.message}\n`);
}
