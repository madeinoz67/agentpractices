// author: Stephen Eaton
// Deterministic half of the agentpractices skill eval (BP-0018 rule 15): real tasks run against the
// shipped script over a fixture corpus. The judged half, the rubric and the threshold are in
// rubric.md and tasks.md. Usage: bun <skill dir>/evals/run.ts
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(import.meta.dir, '..', 'scripts', 'practices.ts');
const THRESHOLD = 6;
const fixture = mkdtempSync(join(tmpdir(), 'ap-eval-'));
const cache = mkdtempSync(join(tmpdir(), 'ap-eval-cache-'));
const emptyCache = mkdtempSync(join(tmpdir(), 'ap-eval-empty-'));

const practice = (id: string, domain: string, role: string, stage: string, version: string, title: string) => ({
  id, title, description: `${title} description.`, domain, domain_path: ['Software Engineering'], type: 'guideline',
  roles: [role], stage: [stage], status: 'draft', version, updated: '2026-12-01', reviewed: '2026-12-01',
  review_by: '2027-06-01', content_hash: 'sha256:fixture', superseded_by: null,
  url: '', md_url: `${id}@${version}.md`, report_url: '',
});
const md = (id: string, rule: string) => `---\ntitle: ${id}\nid: ${id}\n---\n\n## Rules\n\n1. **MUST** ${rule}\n`;

writeFileSync(join(fixture, 'catalog.json'), JSON.stringify({
  version: 1, taxonomy_version: '0.0.1', generated: '2026-12-04T00:00:00.000Z', base_url: '', count: 2,
  practices: [
    practice('BP-9001', 'D.SWE.CLI', 'implementer', 'build', '1.0.1', 'Design CLIs'),
    practice('BP-9002', 'D.SWE.VCS', 'reviewer', 'verify', '1.0.0', 'Review changes'),
  ],
}));
writeFileSync(join(fixture, 'taxonomy.json'), JSON.stringify({
  version: '0.0.1',
  domains: [{ id: 'D.SWE', label: 'Software Engineering', children: [
    { id: 'D.SWE.CLI', label: 'CLI Design', children: [] },
    { id: 'D.SWE.VCS', label: 'Version Control & Review', children: [] },
  ] }],
  facets: {
    role: [{ id: 'any' }, { id: 'implementer' }, { id: 'reviewer' }],
    stage: [{ id: 'build' }, { id: 'verify' }],
    type: [{ id: 'guideline' }],
    status: [{ id: 'draft' }],
  },
}));
writeFileSync(join(fixture, 'BP-9001@1.0.1.md'), md('BP-9001', 'design the CLI for an agent.'));
writeFileSync(join(fixture, 'BP-9002@1.0.0.md'), md('BP-9002', 'review the change before it merges.'));

const server = Bun.serve({
  port: 0,
  fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    const file = join(fixture, path);
    return existsSync(file) ? new Response(Bun.file(file)) : new Response('not found', { status: 404 });
  },
});
const base = `http://localhost:${server.port}/`;

interface Outcome { code: number; out: string; err: string }
const run = async (args: string[], cacheDir = cache): Promise<Outcome> => {
  const p = Bun.spawn(['bun', SCRIPT, ...args], {
    env: { ...process.env, AGENTPRACTICES_URL: base, AGENTPRACTICES_CACHE: cacheDir },
    stdout: 'pipe', stderr: 'pipe',
  });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { code, out, err };
};
const ids = (o: Outcome) => (JSON.parse(o.out).practices as { id: string }[]).map((x) => x.id).join(',');

interface Case { id: string; task: string; args: string[]; cache?: string; check: (o: Outcome) => boolean }
const cases: Case[] = [
  {
    id: 'select-cli', task: 'Which practices apply to an implementer building a CLI?',
    args: ['list', '-q', '--domain', 'D.SWE.CLI', '--role', 'implementer', '--stage', 'build'],
    check: (o) => o.code === 0 && ids(o) === 'BP-9001',
  },
  {
    id: 'parent-domain', task: 'Select everything in Software Engineering, including its child domains.',
    args: ['list', '-q', '--domain', 'D.SWE'],
    check: (o) => o.code === 0 && ids(o) === 'BP-9001,BP-9002',
  },
  {
    id: 'read-rules', task: 'Read the rules of BP-9001 and cite it.',
    args: ['get', '-q', 'BP-9001'],
    check: (o) => { const j = JSON.parse(o.out); return o.code === 0 && j.rules.startsWith('## Rules') && j.citation === 'BP-9001@1.0.1'; },
  },
  {
    id: 'check-citation', task: 'Is BP-9001@1.0.0 still current?',
    args: ['check', '-q', 'BP-9001@1.0.0'],
    check: (o) => o.code === 0 && JSON.parse(o.out).results[0].change === 'patch',
  },
  {
    id: 'usage-error', task: 'Filter by a domain that does not exist.',
    args: ['list', '-q', '--domain', 'D.NOPE'],
    check: (o) => o.code === 2 && o.out === '' && /unknown domain/.test(o.err),
  },
  {
    id: 'offline', task: 'Work with no network and no cache.',
    args: ['list', '-q', '--offline'], cache: emptyCache,
    check: (o) => o.code === 1 && /offline/.test(o.err) && o.out === '',
  },
];

const results = [];
for (const c of cases) {
  const o = await run(c.args, c.cache);
  let ok = false;
  try { ok = c.check(o); } catch { ok = false; }
  results.push({ id: c.id, task: c.task, ok, ...(ok ? {} : { detail: { code: o.code, stderr: o.err.trim().split('\n').pop() } }) });
}
const passed = results.filter((r) => r.ok).length;

server.stop(true);
for (const d of [fixture, cache, emptyCache]) rmSync(d, { recursive: true, force: true });

console.log(JSON.stringify({ skill: 'agentpractices', threshold: THRESHOLD, passed, total: cases.length, results }, null, 2));
process.exit(passed >= THRESHOLD ? 0 : 1);
