// author: Stephen Eaton
// Deterministic half of the use-practices eval: the shipped bundle runs the phase-1 commands
// against a file:// snapshot. Usage: bun <skill dir>/evals/run.ts
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = join(import.meta.dir, '../../../../..');
const BUNDLE = join(import.meta.dir, '..', 'scripts', 'agentpractices.js');
const SNAPSHOT = pathToFileURL(join(REPO, 'packages/cli/tests/fixtures/snapshot/catalog.json')).href;

const root = mkdtempSync(join(tmpdir(), 'ap-use-eval-'));
writeFileSync(join(root, 'package.json'), '{}');
writeFileSync(join(root, 'AGENTS.md'), '# agents\n');

interface Outcome {
  code: number | null;
  out: string;
  err: string;
}

const run = (...args: string[]): Outcome => {
  const p = Bun.spawnSync(['bun', BUNDLE, ...args, '--root', root], {
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

const json = (o: Outcome) => JSON.parse(o.out);

interface Case {
  id: string;
  task: string;
  run: () => Outcome;
  check: (o: Outcome) => boolean;
}

const cases: Case[] = [
  {
    id: 'init',
    task: 'Adopt the practices that govern this repository.',
    run: () => run('init', '--catalog', SNAPSHOT, '--json'),
    check: (o) => o.code === 0 && json(o).command === 'init' && json(o).practices.length > 0,
  },
  {
    id: 'add',
    task: 'Add a practice the filters did not select.',
    run: () => run('add', 'BP-0144', '--json'),
    check: (o) => o.code === 0 && json(o).newlySelected.includes('BP-0144'),
  },
  {
    id: 'lock',
    task: 'Resolve the manifest into the lock without changing it.',
    run: () => run('lock', '--json'),
    check: (o) => o.code === 0 && json(o).command === 'lock',
  },
  {
    id: 'sync',
    task: 'Make the vendored copies match the lock.',
    run: () => run('sync', '--json'),
    check: (o) => o.code === 0 && json(o).command === 'sync',
  },
  {
    id: 'check',
    task: 'Validate the lock, its bytes and its config.',
    run: () => run('check', '--json'),
    check: (o) => o.code === 0 && json(o).ok === true,
  },
  {
    id: 'remove',
    task: 'Remove the practice that was added explicitly.',
    run: () => run('remove', 'BP-0144', '--reason', 'eval', '--json'),
    check: (o) => o.code === 0 && json(o).removed.includes('BP-0144'),
  },
  {
    id: 'check-again',
    task: 'Check the repository after the removal.',
    run: () => run('check', '--json'),
    check: (o) => o.code === 0 && json(o).ok === true,
  },
];

let passed = 0;
for (const c of cases) {
  const outcome = c.run();
  const ok = c.check(outcome);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.id}: ${c.task}`);
  if (!ok) {
    console.log(`  exit ${outcome.code}`);
    if (outcome.out) console.log(`  stdout: ${outcome.out.trim()}`);
    if (outcome.err) console.log(`  stderr: ${outcome.err.trim()}`);
  }
  if (ok) passed++;
}

rmSync(root, { recursive: true, force: true });
console.log(`${passed}/${cases.length} use-practices eval cases passed`);
process.exit(passed === cases.length ? 0 : 1);
