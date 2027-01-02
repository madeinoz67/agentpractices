// author: Stephen Eaton
// #409: the starlight-llms-txt outputs carry each page's raw body without its frontmatter, so a
// blueprint's members — which live in `composes` frontmatter — are generated into those outputs as
// Markdown at build time, from the same `blueprintMembers()` resolver the HTML table uses (#405).
// The source pages, their .md copies and catalog.json are never touched.
import type { BlueprintSlotRows } from './practices';

/** One blueprint to inject: its page identity (how the plugin headed its segment) and resolved slots. */
export interface BlueprintLlmsEntry {
  title: string;
  description: string;
  slots: BlueprintSlotRows[];
}

export interface InjectResult {
  content: string;
  /** Segments the members section was appended to. */
  injected: number;
  /** Human-readable reasons a blueprint could not be placed; empty when all went well. */
  skipped: string[];
}

/**
 * One table cell. A backslash is escaped first, then pipes: escaping only the pipe would let a
 * literal backslash before it re-open the escaped pipe (`\\|` renders one backslash and a real
 * cell boundary), and a newline would break the row.
 */
const cell = (s: string) => s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

/**
 * The Members section as Markdown, mirroring the rendered page (#405): the same lead sentence, one
 * table per slot in frontmatter order, and the same columns in the same order as the HTML table —
 * phase, the member's ID linked to its page with its title, need, status and why.
 */
export function membersSectionMarkdown(slots: BlueprintSlotRows[], baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const lines = [
    '## Members',
    '',
    'This blueprint assembles the practices below. One table per slot. Build the members in phase order, across all slots.',
  ];
  for (const s of slots) {
    lines.push('', `### ${s.slot}`, '', '| Phase | Member | Need | Status | Why |', '| --- | --- | --- | --- | --- |');
    for (const m of s.members) {
      lines.push(`| ${m.phase} | [${cell(`${m.id} ${m.title}`)}](${base}${m.slug}/) | ${cell(m.need)} | ${cell(m.status)} | ${cell(m.why)} |`);
    }
  }
  return lines.join('\n');
}

/**
 * Split a generated llms file into page segments. The plugin joins pages with a blank line and each
 * page starts with a `# ` heading, but a fenced code block can contain the same shape, so fences
 * are skipped while scanning: a boundary inside a fence is not a boundary.
 */
export function splitPageSegments(content: string): string[] {
  const out: string[] = [];
  let fence = ''; // '' outside a fence, else the opening marker (` or ~)
  let start = 0;
  for (let i = 0; i < content.length; i++) {
    if (content[i] !== '\n') continue;
    const line = content.slice(i + 1);
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (m) {
      // A fence line either opens a fence or closes the open one, wherever it sits.
      fence = fence ? (m[1][0] === fence ? '' : fence) : m[1][0];
      continue;
    }
    // A boundary is a blank line (content[i - 1] is also a newline) before a `# ` heading. The
    // segment ends before the blank line's first newline, so joining with '\n\n' rebuilds the file.
    if (!fence && i - 1 > start && content[i - 1] === '\n' && /^# /.test(line)) {
      out.push(content.slice(start, i - 1));
      start = i + 1;
    }
  }
  out.push(content.slice(start));
  return out;
}

/**
 * Append each blueprint's members section to its own page segment. A segment belongs to a blueprint
 * when it starts with the page's `# title` heading and carries its `> description` line, so a page
 * that shares only a title is not touched. Injection is idempotent: a segment that already carries
 * a Members section is left alone.
 */
export function injectBlueprintMembers(content: string, blueprints: BlueprintLlmsEntry[], baseUrl: string): InjectResult {
  const skipped: string[] = [];
  if (!blueprints.length) return { content, injected: 0, skipped };
  const segments = splitPageSegments(content);
  const markdown = new Map(blueprints.map((b) => [b, membersSectionMarkdown(b.slots, baseUrl)]));
  let injected = 0;
  for (const bp of blueprints) {
    const head = `# ${bp.title}\n\n> ${bp.description}\n`;
    const at = segments.map((s, i) => (s.startsWith(head) ? i : -1)).filter((i) => i >= 0);
    if (at.length === 0) continue; // this output does not carry the page (e.g. another domain's set)
    if (at.length > 1) {
      skipped.push(`${bp.title}: ${at.length} pages share its heading and description; members not injected`);
      continue;
    }
    const seg = segments[at[0]];
    if (/\n## Members\n|^## Members\n/.test(seg)) continue; // already injected (or written by hand, which the template forbids)
    segments[at[0]] = `${seg.replace(/\n+$/, '')}\n\n${markdown.get(bp)}`;
    injected++;
  }
  return { content: segments.join('\n\n'), injected, skipped };
}
