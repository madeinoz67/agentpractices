// author: Stephen Eaton
// Record a deterministic slice of the real catalogue for hermetic CLI tests.
// Not a test: `bun test` does not run this file. Usage: bun packages/cli/tests/fixtures/record.ts
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadPractices } from '../../../../scripts/lib/practices';
import { loadTaxonomy } from '../../../../scripts/lib/taxonomy';
import { buildCatalog, buildTaxonomyJson } from '../../../../scripts/lib/emit';
import { contentHash } from '../../../../scripts/lib/version-guard';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const SOURCE = join(ROOT, 'src/content/docs');
const OUT = join(import.meta.dir, 'snapshot');
const MD = join(OUT, 'md');
const IDS = ['BP-0001', 'BP-0018', 'BP-0074', 'BP-0094', 'BP-0100', 'BP-0144', 'BP-0145'];
const GENERATED = '2026-12-06T00:00:00.000Z';

const taxonomy = loadTaxonomy(join(ROOT, 'taxonomy'));
const all = loadPractices(SOURCE);
const missing = IDS.filter((id) => !all.some((p) => p.id === id));
if (missing.length) throw new Error(`snapshot ids missing from the corpus: ${missing.join(', ')}`);

const selected = all.filter((p) => IDS.includes(p.id)).sort((a, b) => a.id.localeCompare(b.id));
const catalog = buildCatalog(all, taxonomy, { baseUrl: 'https://agentpractices.dev/', generated: GENERATED });
catalog.practices = catalog.practices
  .filter((p) => IDS.includes(p.id))
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((p) => ({ ...p, md_url: `md/${p.id}@${p.version}.md` }));
catalog.count = catalog.practices.length;

rmSync(MD, { recursive: true, force: true });
mkdirSync(MD, { recursive: true });

const hashes: Record<string, string> = {};
for (const p of selected) {
  writeFileSync(join(MD, `${p.id}@${p.version}.md`), readFileSync(p.file));
  hashes[p.id] = contentHash(p);
  const entry = catalog.practices.find((x) => x.id === p.id)!;
  if (entry.content_hash !== hashes[p.id]) throw new Error(`${p.id}: catalogue hash differs from contentHash`);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
writeFileSync(join(OUT, 'taxonomy.json'), JSON.stringify(buildTaxonomyJson(taxonomy), null, 2) + '\n');
writeFileSync(join(OUT, 'hashes.json'), JSON.stringify(hashes, null, 2) + '\n');
console.log(`recorded ${selected.length} practices to ${OUT}`);
