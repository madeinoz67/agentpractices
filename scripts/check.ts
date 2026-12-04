// author: Stephen Eaton
// Validate taxonomy + practices. Exit 1 on any error. Usage: bun scripts/check.ts
import { readFileSync } from 'node:fs';
import type { Issue } from './lib/taxonomy';
import { loadTaxonomy, validateTaxonomy } from './lib/taxonomy';
import { findUnidentified, loadPractices, sectionIssues, validatePractices } from './lib/practices';
import { findSyncDuplicates } from './lib/hygiene';

const t = loadTaxonomy('taxonomy');
const ps = loadPractices('src/content/docs');
// BP-0144 rule 2: the corpus carries its own version, and the release record names it.
const corpus = JSON.parse(readFileSync('corpus.json', 'utf8')) as { version?: string; released?: string };
const corpusIssues: Issue[] = [];
if (!/^\d+\.\d+\.\d+$/.test(corpus.version ?? ''))
  corpusIssues.push({ level: 'error', code: 'E_CORPUS_VERSION', msg: `corpus.json version ${corpus.version ?? ''} is not semver` });
if (!/^\d{4}-\d{2}-\d{2}$/.test(corpus.released ?? ''))
  corpusIssues.push({ level: 'error', code: 'E_CORPUS_RELEASED', msg: `corpus.json released must be YYYY-MM-DD` });
else if (!readFileSync('RELEASES.md', 'utf8').includes(`| ${corpus.version} |`))
  corpusIssues.push({ level: 'error', code: 'E_CORPUS_RELEASES', msg: `RELEASES.md has no row for corpus ${corpus.version}` });

const issues = [
  ...corpusIssues,
  ...validateTaxonomy(t),
  ...validatePractices(ps, t, { checkPath: true }),
  ...ps.flatMap((p) => sectionIssues(p)),
  ...findUnidentified('src/content/docs', t),
  ...findSyncDuplicates('.'),
];
for (const i of issues) console[i.level === 'error' ? 'error' : 'warn'](`${i.level.toUpperCase()} ${i.code} ${i.msg}`);
const errors = issues.filter((i) => i.level === 'error').length;
console.log(`checked ${t.concepts.length} concepts, ${ps.length} practices: ${errors} error(s), ${issues.length - errors} warning(s)`);
process.exit(errors ? 1 : 0);
