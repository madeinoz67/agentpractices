// author: Stephen Eaton
// Report rule pairs that may restate the same obligation. Report only; exits 0.
// Usage: bun run duplicates [--threshold 0.5] [--containment 0.9]
import { appendFileSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findDuplicatePairs, type Rule } from './lib/duplicates';

const args = process.argv.slice(2);
const flag = (name: string, fallback: number): number => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? Number(args[i + 1]) : fallback;
};
const jaccard = flag('--threshold', 0.5);
const containment = flag('--containment', 0.9);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.name.endsWith('.md')) out.push(path);
  }
  return out;
}

const rules: Rule[] = [];
for (const path of walk('src/content/docs')) {
  const text = readFileSync(path, 'utf8');
  if (!text.startsWith('---')) continue;
  const id = text.match(/^id: (BP-\d+)$/m)?.[1];
  if (!id) continue;
  const re = /^(\d+)\. \*\*(?:MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\* (.+)$/gm;
  for (const m of text.matchAll(re)) {
    rules.push({ practice: id, number: Number(m[1]), text: m[2].replace(/\[BP-\d+\]\([^)]*\)/g, '').trim() });
  }
}

const pairs = findDuplicatePairs(rules, { jaccard, containment });
for (const p of pairs) {
  console.log(`${p.jaccard.toFixed(2)} j / ${p.containment.toFixed(2)} c  ${p.a.practice} R${p.a.number}  ~  ${p.b.practice} R${p.b.number}`);
  console.log(`   ${p.a.text.slice(0, 120)}`);
  console.log(`   ${p.b.text.slice(0, 120)}`);
}
const summary = `${rules.length} rules, ${pairs.length} candidate pair(s) at jaccard>=${jaccard} or containment>=${containment}`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Duplicate rule check\n\n${summary}\n`);
