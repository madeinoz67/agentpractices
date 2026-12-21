// author: Stephen Eaton
// Prove that the deployed site serves the commit that was built, and refuse a rollback (BP-0148).
// Usage:
//   bun scripts/verify-deploy.ts [--expect SHA] [--base URL] [--retries N] [--interval MS]
//   bun scripts/verify-deploy.ts --preflight [--expect SHA] [--base URL]
//   --expect SHA   the commit the deployment must serve (default: git HEAD)
//   --base URL     the site to check (default: https://agentpractices.dev/)
//   --preflight    before a deploy: fail when the live commit is newer than --expect
//   --retries N    how many times to wait for deploy.json to show the commit (default 12)
//   --interval MS  wait between attempts (default 5000)
import { execFileSync } from 'node:child_process';
import { BASE_URL } from './lib/site';
import { rulesIndexIssues } from './lib/rules-index';

export interface DeployIdentity { commit: string; generated: string; corpus_version: string; count: number; identity: string }

const args = process.argv.slice(2);
const opt = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const usage = (msg: string): never => { console.error(`verify-deploy: ${msg}. Run with --help for the usage.`); process.exit(2); };

const helpText = () => `verify-deploy — prove the deployed site serves the built commit (BP-0148)

Usage:
  bun scripts/verify-deploy.ts [--expect SHA] [--base URL] [--retries N] [--interval MS]
  bun scripts/verify-deploy.ts --preflight [--expect SHA] [--base URL]

  --expect SHA   the commit the deployment must serve (default: git HEAD)
  --base URL     the site to check (default: ${BASE_URL})
  --preflight    before a deploy: fail when the live commit is newer than --expect
  --retries N    how many times to wait for deploy.json to show the commit (default 12)
  --interval MS  wait between attempts (default 5000)

Exit codes: 0 the deployed identity matches and the smoke checks pass, 1 it does not, 2 usage error.`;

if (args.includes('-h') || args.includes('--help')) { console.log(helpText()); process.exit(0); }

const base = (opt('--base') ?? BASE_URL).replace(/\/+$/, '/');
const preflight = args.includes('--preflight');
const retries = Number(opt('--retries') ?? 12);
const interval = Number(opt('--interval') ?? 5000);
if (!Number.isInteger(retries) || retries < 1) usage('--retries needs a positive integer');
if (!Number.isInteger(interval) || interval < 0) usage('--interval needs a non-negative integer');

function headSha(): string {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch { return usage('cannot read HEAD; pass --expect'); }
}
const expect = opt('--expect') ?? headSha();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fail = (msg: string): never => { console.error(`verify-deploy: ${msg}`); process.exit(1); };

export async function fetchIdentity(baseUrl: string): Promise<DeployIdentity | null> {
  const res = await fetch(`${baseUrl}deploy.json`, { signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`deploy.json: HTTP ${res.status}`);
  return (await res.json()) as DeployIdentity;
}

/** True when `ancestor` is in `descendant`'s history, so deploying `descendant` moves forward. */
export const isAncestor = (ancestor: string, descendant: string): boolean => {
  try { execFileSync('git', ['merge-base', '--is-ancestor', ancestor, descendant], { stdio: 'ignore' }); return true; }
  catch { return false; }
};

async function text(path: string): Promise<string> {
  const res = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) fail(`${path}: HTTP ${res.status} at ${base}`);
  return res.text();
}

async function main() {
  if (preflight) {
    let live: DeployIdentity | null = null;
    try { live = await fetchIdentity(base); }
    catch (e) { console.error(`verify-deploy: live identity unavailable (${(e as Error).message}); no rollback check`); }
    if (!live) { console.log(JSON.stringify({ ok: true, preflight: true, note: 'no live identity to compare' })); return; }
    if (live.commit === expect || isAncestor(live.commit, expect)) {
      console.log(JSON.stringify({ ok: true, preflight: true, live: live.commit, expect }));
      return;
    }
    fail(`live commit ${live.commit} is not an ancestor of ${expect}; refusing to replace newer content. Deploy from a newer commit`);
  }

  let live: DeployIdentity | null = null;
  for (let i = 0; i < retries; i++) {
    try { live = await fetchIdentity(base); } catch { live = null; }
    if (live?.commit === expect) break;
    if (i < retries - 1) await sleep(interval);
  }
  if (!live) fail(`no deploy.json at ${base}deploy.json after ${retries} attempts; the deploy did not publish`);
  if (live.commit !== expect) fail(`live commit ${live.commit} is not ${expect}; the deploy is stale, and the build is not proof that it served`);

  const checks: string[] = [];
  if (!(await text('llms.txt')).startsWith('# ')) fail('llms.txt does not start with the site title');
  checks.push('llms.txt');
  const cat = JSON.parse(await text('catalog.json')) as { count: number; practices: { id: string; version: string; content_hash: string; md_url: string }[] };
  if (cat.count !== live.count) fail(`catalog.json has ${cat.count} practices; deploy.json says ${live.count}`);
  checks.push('catalog.json');
  // rules.json must describe the same practices, versions and content as the catalogue, not only the same count.
  const rules = JSON.parse(await text('rules.json'));
  let schema: { $id?: unknown } | null = null;
  try { schema = JSON.parse(await text('rules.schema.json')); } catch { schema = null; }
  const problems = rulesIndexIssues(cat, rules, schema);
  if (problems.length) fail(`rules.json does not match catalog.json: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ` (+${problems.length - 5} more)` : ''}`);
  checks.push('rules.json', 'rules.schema.json');
  const md = cat.practices[0]?.md_url;
  if (!md) fail('catalog.json has no practices to smoke-check');
  // Keep the smoke check on the base being verified, whatever origin the catalogue names.
  const target = new URL(new URL(md, base).pathname, base).href;
  const page = await fetch(target, { signal: AbortSignal.timeout(15_000) });
  if (!page.ok) fail(`${target}: HTTP ${page.status}`);
  if (!(await page.text()).includes('## Rules')) fail(`${target} has no Rules section`);
  checks.push(target);

  console.log(JSON.stringify({
    ok: true, preflight: false, commit: live.commit, identity: live.identity, corpus_version: live.corpus_version, checks,
  }, null, 2));
}

if (import.meta.main) main().catch((e: Error) => fail(e.message));
