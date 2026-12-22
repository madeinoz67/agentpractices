// author: Stephen Eaton
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Runs the BP-0187 Bun example against the failure matrix, so an example that gates
// behaviour is exercised, not just read.
const PAGE = 'src/content/docs/software-engineering/version-control-review/bind-each-review-approval-to-the-exact-commit-and-let-the.md';
const REAL_GIT = Bun.which('git') ?? 'git';

function example(): string {
  const md = readFileSync(PAGE, 'utf8');
  const start = md.indexOf('```ts\n');
  const end = md.indexOf('```', start + 6);
  if (start < 0 || end < 0) throw new Error('BP-0187 Bun example not found');
  return md.slice(start + 6, end);
}

const ident = {
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t',
  GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
};
const env = (extra: Record<string, string> = {}) => ({ ...process.env, ...ident, ...extra });

function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(['git', ...args], { cwd, env: env(), stdout: 'pipe', stderr: 'pipe' });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.toString()}`);
  return r.stdout.toString().trim();
}

/** Runs a git command and returns its exit code; for merges that may conflict. */
function gitRaw(cwd: string, ...args: string[]): number {
  return Bun.spawnSync(['git', ...args], { cwd, env: env(), stdout: 'pipe', stderr: 'pipe' }).exitCode;
}

function write(cwd: string, path: string, content: string): void {
  mkdirSync(dirname(join(cwd, path)), { recursive: true });
  writeFileSync(join(cwd, path), content);
}

function commit(cwd: string, msg: string, files: Record<string, string>): string {
  for (const [p, c] of Object.entries(files)) write(cwd, p, c);
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-q', '-m', msg);
  return git(cwd, 'rev-parse', 'HEAD');
}

let repo: string;
let work: string;
let gate: string;
let shimDir: string;
const sha: Record<string, string> = {};

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'bp-0187-repo-'));
  work = mkdtempSync(join(tmpdir(), 'bp-0187-work-'));
  gate = join(work, 'approval-gate.ts');
  writeFileSync(gate, example());

  git(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'base', { 'src/app.txt': 'base\n', 'src/lib.txt': 'base\n', 'docs/readme.md': 'x\n' });
  commit(repo, 'mainchange', { 'src/lib.txt': 'lib\n' });
  commit(repo, 'mainfile', { 'docs/mainfile.md': 'mainfile\n' });
  sha.trusted = git(repo, 'rev-parse', 'HEAD');

  git(repo, 'checkout', '-q', '-b', 'feat', 'main~2');
  sha.reviewed = commit(repo, 'reviewed', { 'src/feature.txt': 'feat\n' });
  sha.allowlistOnly = commit(repo, 'allowlist-only', { '.agent-state/approvals.json': '{"ok":true}\n' });

  git(repo, 'checkout', '-q', 'feat');
  git(repo, 'merge', '-q', '--no-edit', 'main');
  sha.cleanMerge = git(repo, 'rev-parse', 'HEAD');

  git(repo, 'checkout', '-q', '-b', 'evil', sha.allowlistOnly);
  gitRaw(repo, 'merge', '-q', '--no-commit', 'main');
  sha.evilMerge = commit(repo, 'evil-merge', { 'docs/injected.txt': 'injected\n' });

  git(repo, 'checkout', '-q', sha.allowlistOnly);
  sha.disallowed = commit(repo, 'disallowed', { 'src/evil.txt': 'evil\n' });

  git(repo, 'checkout', '-q', '-b', 'fA', sha.allowlistOnly);
  commit(repo, 'side1', { '.agent-state/approvals.json': 'one\n' });
  git(repo, 'checkout', '-q', '-b', 'fB', sha.allowlistOnly);
  commit(repo, 'side2', { '.agent-state/approvals.json': 'two\n' });
  git(repo, 'checkout', '-q', 'fA');
  gitRaw(repo, 'merge', '-q', '--no-commit', 'fB');
  sha.allowlistedConflict = commit(repo, 'resolved-allowlist-conflict', { '.agent-state/approvals.json': 'three\n' });

  git(repo, 'checkout', '-q', '-b', 'o1', sha.allowlistOnly);
  commit(repo, 'o1', { 'src/o1.txt': 'o1\n' });
  git(repo, 'checkout', '-q', '-b', 'o2', sha.allowlistOnly);
  commit(repo, 'o2', { 'src/o2.txt': 'o2\n' });
  git(repo, 'checkout', '-q', '-b', 'o3', sha.allowlistOnly);
  commit(repo, 'o3', { 'src/o3.txt': 'o3\n' });
  git(repo, 'checkout', '-q', 'o1');
  gitRaw(repo, 'merge', '-q', '--no-edit', 'o2', 'o3');
  sha.octopus = git(repo, 'rev-parse', 'HEAD');

  // an unrelated root commit merged in: its files must still be checked
  git(repo, 'checkout', '-q', '--orphan', 'unrelated');
  git(repo, 'rm', '-rqf', '.');
  sha.unrelatedRoot = commit(repo, 'unrelated-root', { 'src/root-only.txt': 'root\n' });
  git(repo, 'checkout', '-q', '-b', 'rootmerge', sha.allowlistOnly);
  gitRaw(repo, 'merge', '-q', '--no-edit', '--allow-unrelated-histories', 'unrelated');
  sha.rootMerge = git(repo, 'rev-parse', 'HEAD');

  shimDir = join(work, 'shim-bin');
  mkdirSync(shimDir, { recursive: true });
  const shim = join(shimDir, 'git');
  writeFileSync(shim, `#!/usr/bin/env bash
if [ "$1" = "diff-tree" ] && [ "\${FAIL_DIFF_TREE:-}" = "1" ]; then
  echo "fatal: simulated diff-tree failure" >&2; exit 128
fi
if [ "$1" = "rev-list" ] && [ "\${FAIL_REV_LIST:-}" = "1" ]; then
  echo "fatal: simulated rev-list failure" >&2; exit 128
fi
exec "${REAL_GIT}" "$@"
`);
  chmodSync(shim, 0o755);
});

afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
});

function runGate(opts: { head: string; reviewed?: string; failDiffTree?: boolean; failRevList?: boolean }): number {
  const e: Record<string, string> = env({
    REVIEWED_COMMIT: opts.reviewed ?? sha.reviewed,
    INSPECTED: opts.head,
    TRUSTED: sha.trusted,
  });
  if (opts.failDiffTree || opts.failRevList) {
    e.PATH = `${shimDir}:${e.PATH}`;
    if (opts.failDiffTree) e.FAIL_DIFF_TREE = '1';
    if (opts.failRevList) e.FAIL_REV_LIST = '1';
  }
  const r = Bun.spawnSync(['bun', 'run', gate], { cwd: repo, env: e, stdout: 'pipe', stderr: 'pipe' });
  return r.exitCode;
}

describe('BP-0187 approval-gate example', () => {
  test('passes an allowlist-only commit', () => expect(runGate({ head: sha.allowlistOnly })).toBe(0));
  test('passes a clean merge of default-branch commits', () => expect(runGate({ head: sha.cleanMerge })).toBe(0));
  test('passes a conflict resolution on an allowlisted path', () => expect(runGate({ head: sha.allowlistedConflict })).toBe(0));
  test('rejects a merge that injects content', () => expect(runGate({ head: sha.evilMerge })).not.toBe(0));
  test('rejects a commit touching a path outside the allowlist', () => expect(runGate({ head: sha.disallowed })).not.toBe(0));
  test('rejects a reviewed commit that is not an ancestor', () =>
    expect(runGate({ head: sha.allowlistOnly, reviewed: sha.disallowed })).not.toBe(0));
  test('rejects an octopus merge', () => expect(runGate({ head: sha.octopus })).not.toBe(0));
  test('rejects a merge that introduces an unrelated root commit', () =>
    expect(runGate({ head: sha.rootMerge })).not.toBe(0));
  test('fails closed on a diff-tree failure', () =>
    expect(runGate({ head: sha.evilMerge, failDiffTree: true })).not.toBe(0));
  test('fails closed on a diff-tree failure for a single commit', () =>
    expect(runGate({ head: sha.disallowed, failDiffTree: true })).not.toBe(0));
  test('fails closed on a rev-list failure', () =>
    expect(runGate({ head: sha.allowlistOnly, failRevList: true })).not.toBe(0));
});
