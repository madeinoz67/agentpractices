// author: Stephen Eaton
// Fail when a practice's content changed since the published catalog without a version bump.
// Also guard permanent rule IDs against the published rules.json (#331): see scripts/lib/rule-ids.ts.
// usage: bun scripts/version-guard.ts [--baseline <catalog.json path or URL>] [--rules-baseline <rules.json path or URL>]
// Default baseline: the live catalog. Unreachable baseline fails in CI (CI=true) and warns locally.
import { loadPractices } from './lib/practices';
import { BASE_URL } from './lib/site';
import { guardVersions, type PublishedEntry } from './lib/version-guard';
import { guardRuleIds, type PublishedRules } from './lib/rule-ids';

const i = Bun.argv.indexOf('--baseline');
const src = (i > 0 && Bun.argv[i + 1]) || process.env.AGENTPRACTICES_BASELINE || `${BASE_URL}catalog.json`;
const j = Bun.argv.indexOf('--rules-baseline');
// The rules index sits beside the catalogue, so a catalogue URL implies its rules.json.
const rulesSrc = (j > 0 && Bun.argv[j + 1]) || process.env.AGENTPRACTICES_RULES_BASELINE
  || (/^https?:\/\/.*catalog\.json$/.test(src) ? src.replace(/catalog\.json$/, 'rules.json') : null);
const inCI = Boolean(process.env.CI);

async function loadJson(from: string): Promise<{ practices: unknown[] } | null> {
  try {
    const json = /^https?:\/\//.test(from)
      ? await (await fetch(from, { signal: AbortSignal.timeout(15_000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; })).json()
      : await Bun.file(from).json();
    if (!Array.isArray((json as { practices?: unknown }).practices)) throw new Error('no practices array');
    return json as { practices: unknown[] };
  } catch (e) {
    console[inCI ? 'error' : 'warn'](`${inCI ? 'ERROR' : 'WARN'} version-guard: cannot read baseline ${from}: ${(e as Error).message}`);
    return null;
  }
}

const published = (await loadJson(src))?.practices as PublishedEntry[] | undefined;
if (!published) process.exit(inCI ? 1 : 0);
const hashed = published.filter((p) => p.content_hash).length;
if (!hashed) console.warn(`WARN version-guard: baseline ${src} has no content hashes yet; the first deploy with hashes sets the baseline`);
const local = loadPractices('src/content/docs');
const issues = guardVersions(local, published);
if (rulesSrc) {
  // Fail closed in CI: without the published IDs, a dropped or reused ID would pass unseen.
  const pubRules = (await loadJson(rulesSrc))?.practices as PublishedRules[] | undefined;
  if (!pubRules) process.exit(inCI ? 1 : 0);
  const withIds = pubRules.filter((p) => p.rules?.some((r) => r.id)).length;
  if (!withIds) console.warn(`WARN version-guard: ${rulesSrc} has no rule IDs yet; the first deploy with IDs sets the baseline`);
  issues.push(...guardRuleIds(local, pubRules));
  console.log(`version-guard: compared rule IDs with ${withIds} published practice(s) from ${rulesSrc}`);
} else console.warn('WARN version-guard: no rules.json baseline; rule IDs not compared (pass --rules-baseline)');
for (const x of issues) console.error(`ERROR ${x.code} ${x.msg}`);
console.log(`version-guard: compared with ${published.length} published practice(s) (${hashed} hashed) from ${src}: ${issues.length} error(s)`);
process.exit(issues.length ? 1 : 0);
