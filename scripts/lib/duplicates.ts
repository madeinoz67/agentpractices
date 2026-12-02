// author: Stephen Eaton
// Detect rule pairs that restate the same obligation. Report only: paraphrase volume is
// too high to fail a build on, so this informs an editorial pass rather than gating it.

const STOP = new Set([
  'must', 'should', 'with', 'that', 'this', 'from', 'when', 'each', 'their', 'which',
  'they', 'what', 'into', 'only', 'over', 'than', 'then', 'also', 'have', 'been', 'does',
  'your', 'where', 'before', 'after', 'other', 'some', 'such', 'more', 'most', 'never',
  'always', 'every', 'same', 'make', 'made',
]);

export type Rule = { practice: string; number: number; text: string };

export function tokens(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w)),
  );
}

export function similarity(a: Rule, b: Rule): { jaccard: number; containment: number } {
  const ta = tokens(a.text);
  const tb = tokens(b.text);
  if (ta.size === 0 || tb.size === 0) return { jaccard: 0, containment: 0 };
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared += 1;
  const union = ta.size + tb.size - shared;
  return { jaccard: union === 0 ? 0 : shared / union, containment: shared / Math.min(ta.size, tb.size) };
}

export function findDuplicatePairs(
  rules: Rule[],
  { jaccard = 0.5, containment = 0.9, minTokens = 8 } = {},
): { a: Rule; b: Rule; jaccard: number; containment: number }[] {
  const out: { a: Rule; b: Rule; jaccard: number; containment: number }[] = [];
  for (let i = 0; i < rules.length; i += 1) {
    for (let j = i + 1; j < rules.length; j += 1) {
      const a = rules[i];
      const b = rules[j];
      if (a.practice === b.practice) continue;
      if (tokens(a.text).size < minTokens || tokens(b.text).size < minTokens) continue;
      const s = similarity(a, b);
      if (s.jaccard >= jaccard || (s.containment >= containment && s.jaccard >= 0.35)) {
        out.push({ a, b, ...s });
      }
    }
  }
  return out.sort((x, y) => y.jaccard - x.jaccard);
}
