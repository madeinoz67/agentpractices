// author: Stephen Eaton
// Post-build: emit agent-facing outputs into dist/. Run after `astro build`.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { loadTaxonomy } from './lib/taxonomy';
import { blueprintMembers, loadPractices } from './lib/practices';
import { buildCatalog, buildLlmsTxt, buildSkos, buildTaxonomyJson } from './lib/emit';
import { injectBlueprintMembers } from './lib/llms-members';
import { BASE_URL, DESCRIPTION, TITLE } from './lib/site';
import { sourceCommitSha, sourceCommitTime } from './lib/generated';
import { corpusIdentity } from './lib/version-guard';
import { buildRulesIndex, rulesSchema } from './lib/rules-index';

const DOCS = 'src/content/docs';
const OUT = process.argv[2] ?? 'dist';
const write = (p: string, s: string) => { mkdirSync(dirname(join(OUT, p)), { recursive: true }); writeFileSync(join(OUT, p), s); };
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : /\.mdx?$/.test(n) ? [join(d, n)] : []));

const t = loadTaxonomy('taxonomy');
const ps = loadPractices(DOCS);
const generated = sourceCommitTime();
write('catalog.json', JSON.stringify(buildCatalog(ps, t, { baseUrl: BASE_URL, generated }), null, 2));
// Every rule with its modality, text and digest (#331); its schema sits beside it.
write('rules.json', JSON.stringify(buildRulesIndex(ps, { baseUrl: BASE_URL, generated }), null, 2));
write('rules.schema.json', JSON.stringify(rulesSchema(BASE_URL), null, 2));
write('taxonomy.jsonld', JSON.stringify(buildSkos(t, { baseUrl: BASE_URL }), null, 2));
write('taxonomy.json', JSON.stringify(buildTaxonomyJson(t), null, 2));
write('llms.txt', buildLlmsTxt(ps, t, { baseUrl: BASE_URL, title: TITLE, description: DESCRIPTION }));
// The deploy's identity, so production can be proven against the commit (BP-0148).
write('deploy.json', JSON.stringify({
  commit: sourceCommitSha(), generated, count: ps.length, identity: corpusIdentity(ps),
}, null, 2));
let n = 0;
for (const f of walk(DOCS)) {
  const slug = relative(DOCS, f).replace(/\\/g, '/').replace(/\.mdx?$/, '');
  write(`${slug}.md`, readFileSync(f, 'utf8'));
  n++;
}
write('AGENTS.md', readFileSync(join(DOCS, 'how-agents-use-this-site.md'), 'utf8'));
// #409: the llms outputs carry each page's body without its frontmatter, so a blueprint's members —
// which live in `composes` frontmatter — are generated into them here from the same corpus load and
// the same `blueprintMembers()` resolver the HTML table uses. The plugin's own llms.txt index was
// replaced above and carries no bodies, so only the body-bearing outputs are touched.
const blueprints = ps
  .filter((p) => p.type === 'blueprint')
  .map((p) => ({ title: p.title, description: p.description, slots: blueprintMembers(p, ps) }))
  .filter((b) => b.slots.length > 0);
let llmsOutputs = 0;
if (blueprints.length) {
  // Single-attempt reads (CodeQL TOCTOU): a path that cannot be read is skipped, never pre-checked
  // with existsSync — the same shape scripts/gate.ts settled on for its CodeQL findings.
  let sets: string[] = [];
  try {
    sets = readdirSync(join(OUT, '_llms-txt')).filter((f) => f.endsWith('.txt')).map((f) => `_llms-txt/${f}`);
  } catch { /* this build wrote no per-domain sets */ }
  for (const rel of ['llms-full.txt', 'llms-small.txt', ...sets]) {
    let raw: string;
    try { raw = readFileSync(join(OUT, rel), 'utf8'); } catch { continue; }
    const res = injectBlueprintMembers(raw, blueprints, BASE_URL);
    if (res.injected) { writeFileSync(join(OUT, rel), res.content); llmsOutputs++; }
    for (const s of res.skipped) console.warn(`postbuild: llms members: ${s}`);
  }
}
console.log(`postbuild: ${ps.length} practices, ${t.concepts.length} concepts, ${n} raw .md files, members into ${llmsOutputs} llms outputs → ${OUT}/`);
