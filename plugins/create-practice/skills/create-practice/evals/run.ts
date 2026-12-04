// author: Stephen Eaton
// Deterministic half of the create-practice skill eval (BP-0018 rule 15): real tasks run against the
// shipped script over a throwaway clone. The judged half, the rubric and the threshold are in
// rubric.md and tasks.md. Usage: bun <skill dir>/evals/run.ts
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(import.meta.dir, '..', 'scripts', 'practice.ts');
const ROOT = join(import.meta.dir, '..', '..', '..', '..', '..');
const THRESHOLD = 6;

const repo = mkdtempSync(join(tmpdir(), 'cp-eval-'));
const drafts = mkdtempSync(join(tmpdir(), 'cp-eval-drafts-'));
cpSync(join(ROOT, 'taxonomy'), join(repo, 'taxonomy'), { recursive: true });
cpSync(join(ROOT, 'AGENTS.md'), join(repo, 'AGENTS.md'));
writeFileSync(join(repo, 'CHANGELOG.md'), '# Changelog\n\n## Unreleased\n\n- old\n');
mkdirSync(join(repo, 'src/content/docs/software-engineering/cli-design'), { recursive: true });
writeFileSync(join(repo, 'src/content/docs/software-engineering/cli-design/taken.md'), '---\ntitle: x\nid: BP-9001\n---\n');

const draft = (over: Record<string, unknown> = {}) => ({
  title: 'Pin MCP server versions', problem: 'Upstream releases change tools without review.',
  domain: 'D.SWE.CLI', type: 'guideline', roles: ['implementer'], stage: ['build'],
  rules: '1. **MUST** pin every MCP server to an exact version.\n', related: [], sources: [], ...over,
});
const draftFile = (name: string, over: Record<string, unknown> = {}) => {
  const file = join(drafts, name);
  writeFileSync(file, JSON.stringify(draft(over)));
  return file;
};
const badRules = draftFile('bad-rules.json', { rules: '1. pin every MCP server.' });
const badDomain = draftFile('bad-domain.json', { domain: 'D.NOPE' });

interface Outcome { code: number; out: string; err: string }
const run = async (...args: string[]): Promise<Outcome> => {
  const p = Bun.spawn(['bun', SCRIPT, ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { code, out, err };
};
const scaffold = ['--repo', repo, '--domain', 'D.SWE.CLI', '--title', 'Pin MCP server versions',
  '--description', 'd', '--type', 'guideline', '--roles', 'implementer', '--stage', 'build'];

interface Case { id: string; task: string; args: string[]; check: (o: Outcome) => boolean }
const cases: Case[] = [
  {
    id: 'taxonomy', task: 'Which domain should a CLI practice use?',
    args: ['taxonomy', '--repo', repo],
    check: (o) => o.code === 0 && o.out.includes('D.SWE.CLI'),
  },
  {
    id: 'rule-keyword', task: 'Propose a draft whose first rule has no MUST or SHOULD keyword.',
    args: ['propose', '--repo', repo, '--no-overlap', '--draft', badRules],
    check: (o) => o.code === 1 && /keyword/.test(o.err) && o.out === '',
  },
  {
    id: 'unknown-domain', task: 'Propose a draft filed under a domain that does not exist.',
    args: ['propose', '--repo', repo, '--no-overlap', '--draft', badDomain],
    check: (o) => o.code === 1 && /unknown domain/.test(o.err) && o.out === '',
  },
  {
    id: 'id-taken', task: 'Scaffold a page with an ID that is already used.',
    args: ['scaffold', ...scaffold, '--id', 'BP-9001'],
    check: (o) => o.code === 1 && /already used/.test(o.err) && o.out === '',
  },
  {
    id: 'dry-run', task: 'Preview a scaffold without writing.',
    args: ['scaffold', ...scaffold, '--id', 'BP-9002', '--dry-run'],
    check: (o) => { const j = JSON.parse(o.out); return o.code === 0 && j.dry_run === true && !existsSync(join(repo, j.file)); },
  },
  {
    id: 'usage', task: 'Run a command that does not exist.',
    args: ['nonsense'],
    check: (o) => o.code === 1 && /usage/.test(o.err) && o.out === '',
  },
];

const results = [];
for (const c of cases) {
  const o = await run(...c.args);
  let ok = false;
  try { ok = c.check(o); } catch { ok = false; }
  results.push({ id: c.id, task: c.task, ok, ...(ok ? {} : { detail: { code: o.code, stderr: o.err.trim().split('\n').pop() } }) });
}
const passed = results.filter((r) => r.ok).length;

for (const d of [repo, drafts]) rmSync(d, { recursive: true, force: true });

console.log(JSON.stringify({ skill: 'create-practice', threshold: THRESHOLD, passed, total: cases.length, results }, null, 2));
process.exit(passed >= THRESHOLD ? 0 : 1);
