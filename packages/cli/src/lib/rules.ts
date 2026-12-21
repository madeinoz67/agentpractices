// author: Stephen Eaton
import { createHash } from 'node:crypto';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { IntegrityError } from './errors';

export type Keyword = 'MUST' | 'SHOULD' | 'MAY';
export type Modality = 'MUST' | 'MUST NOT' | 'SHOULD' | 'SHOULD NOT' | 'MAY';
export interface Rule {
  n: number;
  keyword: Keyword;
}
/** One rule with its text: the numbered line without its number, plus its indented continuation lines. */
export interface RuleText extends Rule {
  modality: Modality;
  text: string;
  digest: string;
}

const NUMBERED = /^(\d+)\.\s+\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;
const BOLD = /\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;

const base = (keyword: string): Keyword =>
  keyword.startsWith('MUST') ? 'MUST' : keyword.startsWith('SHOULD') ? 'SHOULD' : 'MAY';

/**
 * Normalise rule text for its digest: Unicode NFC, then every run of whitespace (line breaks and
 * indentation included) becomes one space, then trim. Reflowing a rule does not change its digest;
 * any change to its words, keywords or punctuation does.
 */
export const normalizeRule = (s: string): string => s.normalize('NFC').replace(/\s+/g, ' ').trim();

/** `sha256:` + SHA-256 of the normalised rule text (UTF-8). The rule number is not part of the text. */
export const ruleDigest = (text: string): string =>
  'sha256:' + createHash('sha256').update(normalizeRule(text), 'utf8').digest('hex');

/**
 * Parse `## Rules` into rules with their text; a malformed catalogue page is an integrity failure.
 * A rule's text is its CommonMark list item, read from the syntax tree, without the number: every
 * line the item owns counts, including a lazy continuation line that is not indented. The line scan
 * checks keywords and numbering; the tree decides where each item ends. When the two disagree on
 * how many rules there are or where each starts, the page fails rather than guessing.
 */
export function parseRuleTexts(markdown: string): RuleText[] {
  const start = /^##[ \t]+Rules[ \t]*$/m.exec(markdown);
  if (!start) throw new IntegrityError('practice has no "## Rules" section');
  const rest = markdown.slice(start.index + start[0].length);
  const next = /^##[ \t]+/m.exec(rest);
  const section = (next ? rest.slice(0, next.index) : rest).replace(/\r\n?/g, '\n');

  const numbered: { n: number; modality: Modality; line: number }[] = [];
  section.split('\n').forEach((line, i) => {
    const m = NUMBERED.exec(line);
    if (m) {
      numbered.push({ n: Number(m[1]), modality: m[2] as Modality, line: i + 1 });
      return;
    }
    if (/^\s*\d+\.\s/.test(line)) throw new IntegrityError(`rule line has no bold MUST/SHOULD/MAY keyword: ${line.trim().slice(0, 80)}`);
    // An unindented bold keyword outside a numbered item is a malformed rule. Indented nested
    // bullets and continuation lines are part of the rule above, so they are ignored here.
    if (/^\S/.test(line) && BOLD.test(line)) throw new IntegrityError(`rule keyword is not on a numbered item: ${line.trim().slice(0, 80)}`);
  });

  if (!numbered.length) throw new IntegrityError('"## Rules" has no numbered rules');
  for (let i = 0; i < numbered.length; i++) {
    if (numbered[i].n !== i + 1) {
      throw new IntegrityError(`rules are not numbered sequentially from 1: found ${numbered[i].n} at position ${i + 1}`);
    }
  }

  // Top-level ordered list items, in document order, as CommonMark reads them.
  const items = fromMarkdown(section).children.flatMap((node) =>
    node.type === 'list' && node.ordered ? node.children : [],
  );
  if (items.length !== numbered.length) {
    throw new IntegrityError(`"## Rules" has ${numbered.length} numbered rule lines but ${items.length} list items; check indentation and blank lines`);
  }
  return numbered.map(({ n, modality, line }, i) => {
    const pos = items[i].position;
    if (!pos || pos.start.line !== line || pos.start.offset === undefined || pos.end.offset === undefined) {
      throw new IntegrityError(`rule ${n} does not start its own list item; check indentation and blank lines`);
    }
    const text = section
      .slice(pos.start.offset, pos.end.offset)
      .replace(/^\d+\.\s+/, '')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trim();
    return { n, keyword: base(modality), modality, text, digest: ruleDigest(text) };
  });
}

/** Parse `## Rules` into `[{n, keyword}]`, as the lock records them. */
export function parseRules(markdown: string): Rule[] {
  return parseRuleTexts(markdown).map(({ n, keyword }) => ({ n, keyword }));
}
