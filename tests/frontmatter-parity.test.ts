// author: Stephen Eaton
// One YAML parser for the site and the CLI (#399 review, blocker 1): the same raw page must
// hash identically through scripts/lib/practices.ts (site loader) and the CLI's
// practiceFromMarkdown, and a composes value that is not a list must survive loadPractices
// so `bun run check` can report it.
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPractices, validatePractices } from '../scripts/lib/practices';
import { loadTaxonomy } from '../scripts/lib/taxonomy';
import { practiceFromMarkdown } from '../packages/cli/src/lib/frontmatter';
import { contentHash } from '../packages/cli/src/lib/hash';

const t = loadTaxonomy('taxonomy');

/** Write one page into a throwaway docs tree and return the tree root. */
function withPage(body: string): string {
  const root = mkdtempSync(join(tmpdir(), 'ap-parity-'));
  writeFileSync(join(root, 'page.md'), body);
  return root;
}
const cleanup = (root: string) => rmSync(root, { recursive: true, force: true });

// gray-matter (js-yaml, YAML 1.1) and the `yaml` package (YAML 1.2 core) disagree on these
// scalars: 12:30 is sexagesimal 750 vs the string "12:30"; 010 is octal 8 vs decimal 10;
// a bare date is a Date vs a string. One parser must read both sides of the hash.
const TRICKY = `---
title: Parity probe
description: One page whose scalars the two YAML schemas read differently.
id: BP-9998
domain: D.SWE.CLI
type: blueprint
roles: [implementer]
stage: [build]
status: draft
version: 1.0.0
rule_ids: [R1]
updated: 2026-11-24
reviewed: 2026-11-24
review_by: 2027-05-24
related: []
superseded_by: null
sources:
  - title: Times
    url: https://example.test/a
    note: 12:30
  - title: Dates
    url: https://example.test/b
    note: 2026-11-01
composes:
  - slot: check
    members:
      - { id: BP-0161, phase: 010, need: required, why: 12:30 }
      - { id: BP-0194, phase: 2, need: optional, why: 2026-11-01 }
---

## Rules

1. **MUST** hold the seams between the members.
`;

describe('site and CLI parse the same page the same way (#399 blocker 1)', () => {
  test('a page with unquoted 12:30, 010 and bare dates hashes identically through both paths', () => {
    const root = withPage(TRICKY);
    try {
      const site = loadPractices(root)[0];
      const cli = practiceFromMarkdown(readFileSync(join(root, 'page.md'), 'utf8'));
      expect(site.composes![0].members[0]).toEqual({ id: 'BP-0161', phase: 10, need: 'required', why: '12:30' });
      expect(contentHash(site)).toBe(contentHash(cli));
    } finally {
      cleanup(root);
    }
  });

  test('every page in the corpus hashes identically through both paths', () => {
    const ps = loadPractices('src/content/docs');
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) {
      const raw = readFileSync(p.file, 'utf8');
      expect(contentHash(p)).toBe(contentHash(practiceFromMarkdown(raw)));
    }
  });

  test('a CRLF page whose last frontmatter value is hashed parses identically through both paths', () => {
    const crlf = [
      '---', 'title: CRLF probe', 'description: D.', 'id: BP-9998', 'domain: D.SWE.CLI', 'type: guideline',
      'roles: [implementer]', 'stage: [build]', 'status: draft', 'version: 1.0.0', 'rule_ids: [R1]',
      'updated: 2026-11-24', 'reviewed: 2026-11-24', 'review_by: 2027-05-24', 'related: []', 'superseded_by: null',
      'sources:', '  - title: S', '    url: https://example.test/c', '    note: the last frontmatter value',
      '---', '', '## Rules', '', '1. **MUST** x', '',
    ].join('\r\n');
    const root = withPage(crlf);
    try {
      const site = loadPractices(root)[0];
      const cli = practiceFromMarkdown(crlf);
      expect(site.sources[0].note).toBe(cli.sources[0].note);
      expect(contentHash(site)).toBe(contentHash(cli));
    } finally {
      cleanup(root);
    }
  });
});

describe('a composes value that is not a list survives the loader (#399 minor 1)', () => {
  test('check reports it on every type, through loadPractices', () => {
    const root = withPage(`---
title: Not a list
description: D.
id: BP-9998
domain: D.SWE.CLI
type: guideline
roles: [implementer]
stage: [build]
status: draft
version: 1.0.0
rule_ids: [R1]
updated: 2026-11-24
reviewed: 2026-11-24
review_by: 2027-05-24
related: []
superseded_by: null
sources: []
composes: "junk"
---

## Rules

1. **MUST** x
`);
    try {
      const ps = loadPractices(root);
      expect(ps[0].composes).toBeDefined(); // the loader is what dropped it before
      expect(validatePractices(ps, t, { today: '2026-12-31' }).map((i) => i.code)).toContain('E_COMPOSES_LIST');
    } finally {
      cleanup(root);
    }
  });
});
