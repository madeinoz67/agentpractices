// author: Stephen Eaton
// The pull request template is the rubric a change is graded against (BP-0153); this finds a section
// left empty so the scan can fail the pull request rather than trust the author to fill it in.
export const REQUIRED = ['Intent', 'What changed', 'Reversibility', 'Cleanup', 'Verification', 'Building blocks'] as const;

/** Sections that are absent, or present with no content before the next level-2 heading. */
export function emptySections(body: string, required: readonly string[] = REQUIRED): string[] {
  return required.filter((name) => {
    const heading = new RegExp(`^##[ \\t]+${name}[ \\t]*$`, 'im').exec(body);
    if (!heading) return true;
    const rest = body.slice(heading.index + heading[0].length);
    const next = /^##[ \t]+/m.exec(rest);
    return !(next ? rest.slice(0, next.index) : rest).trim();
  });
}
