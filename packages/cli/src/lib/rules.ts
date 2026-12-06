// author: Stephen Eaton
import { IntegrityError } from './errors';

export type Keyword = 'MUST' | 'SHOULD' | 'MAY';
export interface Rule {
  n: number;
  keyword: Keyword;
}

const NUMBERED = /^(\d+)\.\s+\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;
const BOLD = /\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;

const base = (keyword: string): Keyword =>
  keyword.startsWith('MUST') ? 'MUST' : keyword.startsWith('SHOULD') ? 'SHOULD' : 'MAY';

/** Parse `## Rules` into `[{n, keyword}]`; a malformed catalogue page is an integrity failure. */
export function parseRules(markdown: string): Rule[] {
  const start = /^##[ \t]+Rules[ \t]*$/m.exec(markdown);
  if (!start) throw new IntegrityError('practice has no "## Rules" section');
  const rest = markdown.slice(start.index + start[0].length);
  const next = /^##[ \t]+/m.exec(rest);
  const section = next ? rest.slice(0, next.index) : rest;

  const rules: Rule[] = [];
  for (const line of section.split('\n')) {
    const m = NUMBERED.exec(line);
    if (m) {
      rules.push({ n: Number(m[1]), keyword: base(m[2]) });
      continue;
    }
    if (/^\s*\d+\.\s/.test(line)) throw new IntegrityError(`rule line has no bold MUST/SHOULD/MAY keyword: ${line.trim().slice(0, 80)}`);
    // An unindented bold keyword outside a numbered item is a malformed rule. Indented nested
    // bullets and continuation lines are part of the rule above, so they are ignored.
    if (/^\S/.test(line) && BOLD.test(line)) throw new IntegrityError(`rule keyword is not on a numbered item: ${line.trim().slice(0, 80)}`);
  }

  if (!rules.length) throw new IntegrityError('"## Rules" has no numbered rules');
  for (let i = 0; i < rules.length; i++) {
    if (rules[i].n !== i + 1) {
      throw new IntegrityError(`rules are not numbered sequentially from 1: found ${rules[i].n} at position ${i + 1}`);
    }
  }
  return rules;
}
