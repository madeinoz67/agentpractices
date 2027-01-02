// author: Stephen Eaton
// #409: unit tests for the llms members generator and injector. The end-to-end behaviour against a
// real build lives in tests/llms-blueprint-members.test.ts; these pin the pure functions.
import { describe, expect, test } from 'bun:test';
import { injectBlueprintMembers, membersSectionMarkdown, splitPageSegments } from '../scripts/lib/llms-members';
import type { BlueprintLlmsEntry } from '../scripts/lib/llms-members';
import type { BlueprintSlotRows } from '../scripts/lib/practices';

const slots: BlueprintSlotRows[] = [
  {
    slot: 'Check',
    members: [
      { phase: 1, id: 'BP-9101', title: 'Member A', slug: 'operations/evaluation/member-a', need: 'required', status: 'adopted', why: 'the controller decides done' },
      { phase: 2, id: 'BP-9102', title: 'Member B', slug: 'operations/evaluation/member-b', need: 'optional', status: 'draft', why: 'a pipe | and a backslash \\ in the why' },
    ],
  },
];

describe('membersSectionMarkdown (#409)', () => {
  test('mirrors the page: lead sentence, one table per slot, the HTML column order', () => {
    const md = membersSectionMarkdown(slots, 'https://example.org/');
    expect(md).toContain('## Members\n');
    expect(md).toContain('This blueprint assembles the practices below. One table per slot. Build the members in phase order, across all slots.');
    expect(md).toContain('### Check\n');
    expect(md).toContain('| Phase | Member | Need | Status | Why |');
    expect(md.indexOf('### Check')).toBeGreaterThan(md.indexOf('## Members'));
    expect(md).toContain('| 1 | [BP-9101 Member A](https://example.org/operations/evaluation/member-a/) | required | adopted | the controller decides done |');
  });

  test('a pipe in a cell is escaped (backslashes first, so a literal backslash cannot re-open it) and whitespace collapsed', () => {
    const md = membersSectionMarkdown(slots, 'https://example.org/');
    expect(md).toContain('| 2 | [BP-9102 Member B](https://example.org/operations/evaluation/member-b/) | optional | draft | a pipe \\| and a backslash \\\\ in the why |');
  });
});

describe('splitPageSegments (#409)', () => {
  test('splits on a blank line before a heading and rejoins to the original', () => {
    const content = '# First\n\n> first page\n\nbody one\n\n# Second\n\n> second page\n\nbody two';
    const segs = splitPageSegments(content);
    expect(segs).toEqual(['# First\n\n> first page\n\nbody one', '# Second\n\n> second page\n\nbody two']);
    expect(segs.join('\n\n')).toBe(content);
  });

  test('a heading-shaped line inside a fenced code block is not a boundary', () => {
    const content = '# Page\n\n> a page\n\nintro\n\n```\n# not a heading\n\nstill fenced\n```\n\nafter';
    const segs = splitPageSegments(content);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toBe(content);
  });

  test('content with no page headings is one segment', () => {
    expect(splitPageSegments('<SYSTEM>only a system block</SYSTEM>')).toEqual(['<SYSTEM>only a system block</SYSTEM>']);
  });
});

const bp: BlueprintLlmsEntry = { title: 'Fixture blueprint', description: 'A fixture blueprint.', slots };

const file = (extra = '') =>
  `<SYSTEM>system block</SYSTEM>\n\n# Other page\n\n> another page\n\nother body\n\n# Fixture blueprint\n\n> A fixture blueprint.\n\nblueprint body\n${extra}`;

describe('injectBlueprintMembers (#409)', () => {
  test('appends the members to the blueprint segment only, keeping other pages untouched', () => {
    const res = injectBlueprintMembers(file(), [bp], 'https://example.org/');
    expect(res.injected).toBe(1);
    expect(res.skipped).toEqual([]);
    const other = splitPageSegments(res.content).find((s) => s.startsWith('# Other page'));
    expect(other).toBe('# Other page\n\n> another page\n\nother body');
    const seg = res.content.split(/\n\n(?=# )/).find((s) => s.startsWith('# Fixture blueprint'))!;
    expect(seg.indexOf('## Members')).toBeGreaterThan(seg.indexOf('blueprint body'));
    expect(seg).toContain('| 1 | [BP-9101 Member A](https://example.org/operations/evaluation/member-a/) |');
  });

  test('a file that does not carry the page is returned unchanged', () => {
    const content = '# Other page\n\n> another page\n\nother body';
    const res = injectBlueprintMembers(content, [bp], 'https://example.org/');
    expect(res.content).toBe(content);
    expect(res.injected).toBe(0);
  });

  test('injection is idempotent: a second pass changes nothing', () => {
    const once = injectBlueprintMembers(file(), [bp], 'https://example.org/');
    const twice = injectBlueprintMembers(once.content, [bp], 'https://example.org/');
    expect(twice.content).toBe(once.content);
    expect(twice.injected).toBe(0);
  });

  test('a page that shares the title but not the description is not the blueprint', () => {
    const content = '# Fixture blueprint\n\n> a different description\n\nother body';
    expect(injectBlueprintMembers(content, [bp], 'https://example.org/').injected).toBe(0);
  });

  test('two pages with the blueprint heading and description are skipped, named, and unchanged', () => {
    const twin = `\n\n# Fixture blueprint\n\n> A fixture blueprint.\n\ntwin body`;
    const res = injectBlueprintMembers(file(twin), [bp], 'https://example.org/');
    expect(res.injected).toBe(0);
    expect(res.content).toBe(file(twin));
    expect(res.skipped).toHaveLength(1);
    expect(res.skipped[0]).toContain('Fixture blueprint');
    expect(res.skipped[0]).toContain('2 pages');
  });

  test('a members section already in the body (which the template forbids) is not duplicated', () => {
    const content = '# Fixture blueprint\n\n> A fixture blueprint.\n\nblueprint body\n\n## Members\n\nwritten by hand';
    const res = injectBlueprintMembers(content, [bp], 'https://example.org/');
    expect(res.injected).toBe(0);
    expect(res.content).toBe(content);
  });

  test('no blueprints to inject is a no-op', () => {
    const content = file();
    expect(injectBlueprintMembers(content, [], 'https://example.org/')).toEqual({ content, injected: 0, skipped: [] });
  });
});
