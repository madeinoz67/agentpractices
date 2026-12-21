// author: Stephen Eaton
// Validate taxonomy + practices. Exit 1 on any error. Usage: bun scripts/check.ts
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { loadTaxonomy, validateTaxonomy } from './lib/taxonomy';
import { coverageIssues, findUnidentified, loadPractices, sectionIssues, validatePractices, type CoverageException } from './lib/practices';
import { findSyncDuplicates } from './lib/hygiene';
import { ruleIdIssues } from './lib/rule-ids';

const t = loadTaxonomy('taxonomy');
const ps = loadPractices('src/content/docs');
const exceptions: CoverageException[] = existsSync('taxonomy/exceptions.yaml')
  ? (parse(readFileSync('taxonomy/exceptions.yaml', 'utf8'))?.exceptions ?? [])
  : [];
const issues = [
  ...validateTaxonomy(t),
  ...validatePractices(ps, t, { checkPath: true }),
  ...coverageIssues(ps, t, exceptions),
  ...ps.flatMap((p) => sectionIssues(p)),
  ...ruleIdIssues(ps),
  ...findUnidentified('src/content/docs', t),
  ...findSyncDuplicates('.'),
];
for (const i of issues) console[i.level === 'error' ? 'error' : 'warn'](`${i.level.toUpperCase()} ${i.code} ${i.msg}`);
const errors = issues.filter((i) => i.level === 'error').length;
console.log(`checked ${t.concepts.length} concepts, ${ps.length} practices: ${errors} error(s), ${issues.length - errors} warning(s)`);
process.exit(errors ? 1 : 0);
