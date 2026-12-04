// author: Stephen Eaton
// The pull request template is the rubric a change is graded against (BP-0153); this finds a section
// left empty so the scan can fail the pull request rather than trust the author to fill it in.
export const REQUIRED = ['Intent', 'System', 'Testing'] as const;

/** The text outside HTML comments: the template's guidance is a comment (BP-0153), not an answer. */
export function withoutComments(s: string): string {
  let out = '';
  let i = 0;
  for (;;) {
    const start = s.indexOf('<!--', i);
    if (start < 0) return out + s.slice(i);
    out += s.slice(i, start);
    const end = s.indexOf('-->', start + 4);
    if (end < 0) return out; // an unclosed comment hides the rest of the section
    i = end + 3;
  }
}

/** Sections that are absent, or present with no content before the next level-2 heading. */
export function emptySections(body: string, required: readonly string[] = REQUIRED): string[] {
  return required.filter((name) => {
    const heading = new RegExp(`^##[ \\t]+${name}[ \\t]*$`, 'im').exec(body);
    if (!heading) return true;
    const rest = body.slice(heading.index + heading[0].length);
    const next = /^##[ \t]+/m.exec(rest);
    return !withoutComments(next ? rest.slice(0, next.index) : rest).trim();
  });
}
