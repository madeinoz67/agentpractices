// author: Stephen Eaton
export type SemverLevel = 'none' | 'patch' | 'minor' | 'major' | 'older';

export function parseSemver(v: string): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) throw new Error(`invalid semver: ${!pa ? a : b}`);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** The change from `from` to `to`; `older` when `to` is behind `from`. */
export function semverLevel(from: string, to: string): SemverLevel {
  const a = parseSemver(from);
  const b = parseSemver(to);
  if (!a || !b) throw new Error(`invalid semver: ${!a ? from : to}`);
  if (a[0] !== b[0]) return b[0] > a[0] ? 'major' : 'older';
  if (a[1] !== b[1]) return b[1] > a[1] ? 'minor' : 'older';
  if (a[2] !== b[2]) return b[2] > a[2] ? 'patch' : 'older';
  return 'none';
}
