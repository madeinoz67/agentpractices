// author: Stephen Eaton
// #405: a blueprint page shows what it assembles. The test builds a small fixture site — its own
// corpus and its own pages, inside this repository so module resolution reaches the real Astro and
// Starlight — rather than reading a practice from src/content/docs. It therefore tests the real
// component, the real loader and the real content schema end to end, without depending on a live
// page in the corpus.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');

const page = (fm: string, body: string) => `---\n${fm.trim()}\n---\n${body}`;

const MEMBER_A = page(`
title: Member A title
description: Member A.
id: BP-9101
domain: D.OPS.EVL
type: guideline
status: adopted
version: 1.2.0
rule_ids: [R1]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-06-01`, '## Rules\n\n1. **MUST** a.\n');

const MEMBER_B = page(`
title: Member B title
description: Member B.
id: BP-9102
domain: D.OPS.EVL
type: pattern
status: draft
version: 1.0.0
rule_ids: [R1]
updated: 2026-12-02
reviewed: 2026-12-02
review_by: 2027-06-02`, '## Rules\n\n1. **MUST** b.\n');

const SAMPLE = page(`
title: Sample practice
description: A sample.
id: BP-9001
domain: D.SWE.CLI
type: guideline
status: draft
version: 1.0.0
rule_ids: [R1]
updated: 2026-11-24
reviewed: 2026-11-24
review_by: 2027-05-24
related: [BP-9100]
sources:
  - title: A source
    url: https://example.org/x
    note: why it matters
composes:
  - slot: check
    members:
      - { id: BP-9101, phase: 1, need: required, why: "a composes list on a page that is not a blueprint" }`, '## Rules\n\n1. **MUST** do the thing.\n');

const BLUEPRINT = page(`
title: Fixture blueprint
description: A fixture blueprint.
id: BP-9100
domain: D.AGT.WF
type: blueprint
roles: [orchestrator]
stage: [build]
status: draft
version: 1.0.0
rule_ids: [R1]
updated: 2027-01-01
reviewed: 2027-01-01
reviewed_members:
  BP-9101: 1.2.0
  BP-9102: 1.0.0
review_by: 2027-07-01
composes:
  - slot: check
    members:
      - { id: BP-9101, phase: 1, need: required, why: "the controller decides done" }
  - slot: review
    members:
      - { id: BP-9102, phase: 4, need: optional, why: "shows whether the reviewer can be trusted" }`, '## Rules\n\n1. **MUST** compose the members.\n');

let site = '';
let buildError = '';

/** One page of the built fixture site, as HTML. */
const html = (slug: string) => readFileSync(join(site, 'dist', slug, 'index.html'), 'utf8');

beforeAll(() => {
  site = mkdtempSync(join(ROOT, '.tmp-blueprint-fixture-'));
  const write = (rel: string, text: string) => {
    const file = join(site, rel);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, text);
  };
  // The fixture site reuses the repository's real component, content schema and site constants by
  // relative path, so a change that breaks the real rendering cannot pass this test.
  write('astro.config.mjs', `import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { BASE_URL } from '../scripts/lib/site.ts';
export default defineConfig({
  site: BASE_URL,
  base: new URL(BASE_URL).pathname,
  outDir: './dist',
  integrations: [starlight({
    title: 'Fixture site', description: 'Fixture site.', social: [], lastUpdated: false,
    components: { MarkdownContent: '../src/components/MarkdownContent.astro' },
    sidebar: [],
  })],
});
`);
  write('src/content.config.ts', `export { collections } from '../../src/content.config.ts';\n`);
  write('src/content/docs/software-engineering/cli/sample.md', SAMPLE);
  write('src/content/docs/operations/evaluation/member-a.md', MEMBER_A);
  write('src/content/docs/operations/evaluation/member-b.md', MEMBER_B);
  write('src/content/docs/agent-engineering/workflow/blueprint.md', BLUEPRINT);

  const build = Bun.spawnSync(['bun', 'x', 'astro', 'build'], { cwd: site, stdout: 'pipe', stderr: 'pipe' });
  if (build.exitCode !== 0) buildError = `${build.stdout.toString()}\n${build.stderr.toString()}`;
});

afterAll(() => { if (site) rmSync(site, { recursive: true, force: true }); });

describe('a built blueprint page shows its members (#405)', () => {
  // A build that cannot run is a failure, never a silent skip: AGENTS.md says a skipped end-to-end
  // suite is not a pass.
  test('the fixture site builds', () => expect(buildError).toBe(''));

  test('the members section is present, named, and introduced', () => {
    const h = html('agent-engineering/workflow/blueprint');
    expect(h).toContain('bp-members');
    expect(h).toContain('>Members</h2>');
    // Slots follow frontmatter order; phase is the build order across them. The lead must say
    // that, not tie build order to the slot order (#407 review).
    expect(h).toContain(
      'This blueprint assembles the practices below. One table per slot. Build the members in phase order, across all slots.',
    );
    expect(h).not.toContain('One table per slot, in build order');
  });

  test('one table per slot, in frontmatter order', () => {
    const h = html('agent-engineering/workflow/blueprint');
    expect(h.match(/<table>/g)?.length).toBe(2);
    const headings = [...h.matchAll(/id="bp-members-slot-([a-z-]+)"/g)].map((m) => m[1]);
    expect(headings).toEqual(['check', 'review']);
  });

  test('each member carries its linked ID, title, need, status and why', () => {
    const h = html('agent-engineering/workflow/blueprint');
    expect(h).toContain('href="/operations/evaluation/member-a/"');
    expect(h).toContain('>BP-9101</span> Member A title');
    expect(h).toContain('href="/operations/evaluation/member-b/"');
    expect(h).toContain('>BP-9102</span> Member B title');
    expect(h).toContain('<td>required</td>');
    expect(h).toContain('<td>optional</td>');
    expect(h).toContain('<td>adopted</td>');
    expect(h).toContain('<td>draft</td>');
    expect(h).toContain('the controller decides done');
    expect(h).toContain('shows whether the reviewer can be trusted');
  });

  test('each member carries its build phase', () => {
    const h = html('agent-engineering/workflow/blueprint');
    expect(h).toContain('<td class="bp-members-phase">1</td>');
    expect(h).toContain('<td class="bp-members-phase">4</td>');
  });

  test('every table header the issue asks for is present', () => {
    const h = html('agent-engineering/workflow/blueprint');
    for (const col of ['Phase', 'Member', 'Need', 'Status', 'Why']) expect(h).toContain(`>${col}</th>`);
  });
});

describe('other page types are unchanged (#405)', () => {
  // The fixture guideline carries a `composes` list, so this pins the component's own blueprint-only
  // gate rather than the absence of the field: a members section must appear only on a blueprint.
  test('a guideline page has no members section even when it carries composes, and keeps its Sources and See also blocks', () => {
    const h = html('software-engineering/cli/sample');
    expect(h).not.toContain('bp-members');
    expect(h).not.toContain('>Members</h2>');
    expect(h).not.toContain('a composes list on a page that is not a blueprint');
    expect(h).toContain('bp-sources');
    expect(h).toContain('bp-see-also');
    expect(h).toContain('A source');
    expect(h).toContain('why it matters');
    expect(h).toContain('Fixture blueprint');
  });

  test('the member pages themselves are untouched', () => {
    for (const slug of ['operations/evaluation/member-a', 'operations/evaluation/member-b']) {
      const h = html(slug);
      expect(h).not.toContain('bp-members');
      expect(h).not.toContain('>Members</h2>');
    }
  });
});
