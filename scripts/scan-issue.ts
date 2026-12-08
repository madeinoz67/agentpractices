// author: Stephen Eaton
// Scan an issue/PR/comment body (from env, never interpolated into the shell) with the deterministic injection rules.
// Writes `count`, `rules` and, for a pull request, `template_missing` to GITHUB_OUTPUT.
// Never echoes the untrusted text back. Always exits 0; the workflow decides.
// Usage: SCAN_KIND=... SCAN_TITLE=... SCAN_BODY=... bun scripts/scan-issue.ts
import { appendFileSync } from 'node:fs';
import { scanText } from './lib/injection';
import { emptySections } from './lib/pr-template';

export const DEPENDABOT = 'dependabot[bot]';
const BADGE = /^.*\]\(https:\/\/dependabot-badges\.githubapp\.com\/badges\/compatibility_score\?[^)\s]*\).*$/gm;

/** Neutralise Dependabot's three known body artefacts, and nothing else: the zero-width space it puts after `@` in
 *  release notes (to stop mentions), its compatibility-score badge, and the renderer's literal
 *  `<!-- raw HTML omitted -->` placeholder. Upstream release-note text is still scanned. */
export function normaliseDependabot(body: string): string {
  return body.replace(/@\u200B/g, '@').replace(BADGE, '').replace(/<!-- raw HTML omitted -->/g, '');
}

/** The delivery pipeline's own comment marker. The merge guard requires `gh_post.ts`, and that script writes this
 *  exact text, so the marker is not hidden content. Every other HTML comment is still scanned. */
const GH_POST_MARKER = /<!-- gh-post: kind=(?:intake-pointer|triage-summary|gate-ask|pr-link|closeout); author=Stephen Eaton -->/g;

export function normalisePipelineMarker(body: string): string {
  return body.replace(GH_POST_MARKER, '');
}

const author = process.env.SCAN_AUTHOR ?? '';
const rawBody = author === DEPENDABOT ? normaliseDependabot(process.env.SCAN_BODY ?? '') : process.env.SCAN_BODY ?? '';
const body = normalisePipelineMarker(rawBody);
const text = [process.env.SCAN_TITLE ?? '', body].join('\n');
const findings = scanText('issue.md', text).filter((f) => f.level === 'error');
const rules = [...new Set(findings.map((f) => f.rule))].sort();
// The template is the rubric the pull request is graded against (BP-0153 rule 8); a bot fills it in its own way.
const templateMissing = process.env.SCAN_KIND === 'pull_request' && !author.endsWith('[bot]') ? emptySections(body) : [];
console.log(`issue scan: ${findings.length} finding(s)${rules.length ? `: ${rules.join(', ')}` : ''}`);
if (templateMissing.length) console.log(`pr template: empty ${templateMissing.join(', ')}`);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `count=${findings.length}\nrules=${rules.join(',')}\ntemplate_missing=${templateMissing.join(',')}\n`);
}
