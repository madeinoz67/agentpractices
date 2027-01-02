// author: Stephen Eaton
// #409 end to end: a real build of the real corpus carries a blueprint's members in every llms
// output that contains the page — llms-full.txt, llms-small.txt and the per-domain set the plugin
// writes — generated from `composes` frontmatter, while the rendered HTML keeps exactly one members
// section. Follows the build-once pattern of tests/plugin.test.ts.
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_URL } from '../scripts/lib/site';
import { blueprintMembers, loadPractices, type Practice } from '../scripts/lib/practices';

const ROOT = join(import.meta.dir, '..');
const DIST = join(ROOT, 'dist');

const practices: Practice[] = loadPractices(join(ROOT, 'src/content/docs'));
const blueprint = practices.find((p) => p.id === 'BP-0195')!;
const slots = blueprintMembers(blueprint, practices);
const memberIds = slots.flatMap((s) => s.members.map((m) => m.id)).sort();
const memberRowCount = (text: string, id: string) => [...text.matchAll(new RegExp(`\\| \\d+ \\| \\[${id} `, 'g'))].length;

// dist/ is usable when the catalogue is current and the members are already in the full output —
// a dist built before this feature would otherwise pass every check below by reading stale files.
const distIsCurrent = () => {
  try {
    const cat = JSON.parse(readFileSync(join(DIST, 'catalog.json'), 'utf8'));
    const full = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
    return !!cat.practices?.[0]?.review_by && full.includes('## Members');
  } catch { return false; }
};

const built =
  distIsCurrent() || Bun.spawnSync(['bun', 'run', 'build'], { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' }).exitCode === 0;
if (!built) console.warn('llms members e2e: SKIPPED — `bun run build` failed, so dist/ could not be read. Not a pass.');

(built ? describe : describe.skip)('a real build carries the members in every llms output (#409)', () => {
  // The corpus contract this suite stands on: BP-0195 is the blueprint with 25 members in 8 slots.
  test('the corpus holds BP-0195 with 25 members in 8 slots', () => {
    expect(blueprint.type).toBe('blueprint');
    expect(memberIds).toHaveLength(25);
    expect(slots).toHaveLength(8);
    expect(new Set(memberIds).size).toBe(25);
  });

  // Read after the build above has run, at describe-body time (the plugin.test.ts pattern), so
  // describe.each below sees the files.
  const files: Record<string, string> = {};
  for (const rel of ['llms-full.txt', 'llms-small.txt', '_llms-txt/agent-engineering.txt']) {
    files[rel] = readFileSync(join(DIST, rel), 'utf8');
  }

  describe.each(Object.entries(files))('%s', (rel, text) => {
    test('carries the page with one Members section', () => {
      expect(text).toContain(`# ${blueprint.title}\n\n> ${blueprint.description}\n`);
      expect([...text.matchAll(/^## Members$/gm)]).toHaveLength(1);
    });

    test('every one of the 25 members appears exactly once as a table row', () => {
      for (const id of memberIds) expect(memberRowCount(text, id)).toBe(1);
    });

    test('the rows carry phase, linked member, need, status and why in the HTML column order', () => {
      const m = slots[0].members[0];
      expect(text).toContain(`| ${m.phase} | [${m.id} ${m.title}](${BASE_URL}${m.slug}/) | ${m.need} | ${m.status} | ${m.why} |`);
      expect(text).toContain('| Phase | Member | Need | Status | Why |');
      for (const s of slots) expect(text).toContain(`### ${s.slot}\n`);
    });
  });

  test('a domain set that does not contain the page carries no members section', () => {
    const setFiles = existsSync(join(DIST, '_llms-txt'))
      ? readdirSync(join(DIST, '_llms-txt')).filter((f) => f.endsWith('.txt') && f !== 'agent-engineering.txt')
      : [];
    expect(setFiles.length).toBeGreaterThan(0); // the plugin writes one set per top-level domain
    for (const f of setFiles) {
      const text = readFileSync(join(DIST, '_llms-txt', f), 'utf8');
      expect(text).not.toContain(`# ${blueprint.title}\n`);
      expect(text).not.toContain('## Members');
    }
  });

  test('the rendered HTML page still has exactly one members section (no duplication)', () => {
    const h = readFileSync(join(DIST, `${blueprint.slug}/index.html`), 'utf8');
    expect([...h.matchAll(/<section class="bp-members"/g)]).toHaveLength(1);
    expect([...h.matchAll(/>Members<\/h2>/g)]).toHaveLength(1);
    // 8 slot tables plus the worked example's own exit-code table; injection must not add a ninth slot table.
    expect([...h.matchAll(/<table>/g)]).toHaveLength(9);
    expect([...h.matchAll(/class="bp-members-scroll"/g)]).toHaveLength(8);
  });
});
