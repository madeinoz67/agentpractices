// author: Stephen Eaton
// Permanent rule identifiers (#331, phase 2).
//
// Each practice lists one ID per rule in `rule_ids`, in rule order, and keeps every ID it has ever
// retired in `retired_rules`. An ID is a per-practice counter, `R<n>`, cited in full as `BP-NNNN.R<n>`.
// It stays with its rule when the rule moves or its wording changes, and is never given to another rule.
import { parseRuleTexts, ruleDigest } from '../../packages/cli/src/lib/rules';
import type { Issue } from './taxonomy';
import { compareSemver } from './version-guard';

export const LOCAL_RULE_ID = /^R[1-9]\d*$/;
export const FULL_RULE_ID = /^(BP-\d{4})\.(R[1-9]\d*)$/;
export const RETIRE_REASONS = ['split', 'merged', 'replaced', 'removed'] as const;
export type RetireReason = (typeof RETIRE_REASONS)[number];

export interface RetiredRule {
  id: string;
  /** The practice version that first published without this rule. */
  retired_in: string;
  reason: RetireReason;
  /** Local (`R17`) or full (`BP-0102.R4`) IDs that carry the obligation now; empty only when `removed`. */
  successors: string[];
  /**
   * Corrections to a published record, oldest first and append-only. Each keeps the reason and
   * successors it replaced, so a historical reference can still be read as it was published.
   */
  amendments?: Amendment[];
}

export interface Amendment {
  /** The practice version that first published the correction. */
  in: string;
  note: string;
  previous: { reason: RetireReason; successors: string[] };
}

/** Reason and successors as a comparable value: successors fully qualified, distinct and sorted. */
export const lineageKey = (practice: string, r: { reason: string; successors?: string[] }) =>
  JSON.stringify({ reason: r.reason, successors: [...new Set((r.successors ?? []).map((s) => fullId(practice, s)))].sort() });

export interface RuleIdPractice {
  id: string;
  file: string;
  version: string;
  body: string;
  rule_ids: string[];
  retired_rules: RetiredRule[];
}

export const ruleNumber = (local: string) => Number(local.slice(1));
/** A successor written locally (`R17`) belongs to the practice that lists it. */
export const fullId = (practice: string, ref: string) => (FULL_RULE_ID.test(ref) ? ref : `${practice}.${ref}`);

/** Corpus-wide checks that need no published baseline. */
export function ruleIdIssues(ps: RuleIdPractice[]): Issue[] {
  const issues: Issue[] = [];
  const err = (p: RuleIdPractice, msg: string) => issues.push({ level: 'error', code: 'E_RULE_IDS', msg: `${p.id} (${p.file}): ${msg}` });

  // Every ID in the corpus, active or retired, so successors can be resolved across practices.
  const known = new Map<string, 'active' | 'retired'>();
  for (const p of ps) {
    for (const r of p.rule_ids ?? []) known.set(`${p.id}.${r}`, 'active');
    for (const r of p.retired_rules ?? []) if (!known.has(`${p.id}.${r.id}`)) known.set(`${p.id}.${r.id}`, 'retired');
  }
  // How many merged records name each successor, to check a merge really joins two or more rules.
  const mergedInto = new Map<string, number>();
  for (const p of ps) for (const r of p.retired_rules ?? []) if (r.reason === 'merged')
    for (const s of r.successors ?? []) mergedInto.set(fullId(p.id, s), (mergedInto.get(fullId(p.id, s)) ?? 0) + 1);

  for (const p of ps) {
    if (!Array.isArray(p.rule_ids) || !p.rule_ids.length) { err(p, 'missing rule_ids: list one ID per rule, in rule order, such as [R1, R2]'); continue; }
    let count = 0;
    try { count = parseRuleTexts(p.body).length; } catch { continue; } // E_RULES reports the parse failure
    if (p.rule_ids.length !== count) err(p, `rule_ids lists ${p.rule_ids.length} IDs for ${count} rules`);

    const seen = new Set<string>();
    for (const r of p.rule_ids) {
      if (!LOCAL_RULE_ID.test(r)) err(p, `rule ID ${r} must match R<n>, such as R14`);
      if (seen.has(r)) err(p, `rule ID ${r} is listed twice`);
      seen.add(r);
    }
    for (const r of p.retired_rules ?? []) {
      const at = `retired rule ${r.id}`;
      if (!LOCAL_RULE_ID.test(String(r.id))) err(p, `${at} must match R<n>`);
      if (seen.has(r.id)) err(p, `${at} is also active or retired twice; an ID is never reused`);
      seen.add(r.id);
      if (!/^\d+\.\d+\.\d+$/.test(String(r.retired_in ?? ''))) err(p, `${at} needs retired_in as x.y.z`);
      else if (compareSemver(r.retired_in, p.version) > 0) err(p, `${at} retired_in ${r.retired_in} is later than version ${p.version}`);
      if (!RETIRE_REASONS.includes(r.reason)) err(p, `${at} reason must be one of ${RETIRE_REASONS.join(', ')}`);
      const listed = Array.isArray(r.successors) ? r.successors : [];
      if (!Array.isArray(r.successors)) err(p, `${at} needs a successors list ([] when removed)`);
      // Count distinct rules, not entries: R1 and BP-0001.R1 in BP-0001 are the same successor.
      const full = listed.map((x) => (LOCAL_RULE_ID.test(x) || FULL_RULE_ID.test(x) ? fullId(p.id, x) : x));
      const succ = listed.filter((_, i) => full.indexOf(full[i]) === i);
      if (succ.length !== listed.length) err(p, `${at} lists the same successor twice`);
      if (r.reason === 'removed' && succ.length) err(p, `${at} is removed, so it has no successors`);
      if (r.reason === 'split' && succ.length < 2) err(p, `${at} is split, so it needs two or more successors`);
      if ((r.reason === 'merged' || r.reason === 'replaced') && succ.length !== 1) err(p, `${at} is ${r.reason}, so it needs exactly one successor`);
      for (const s of succ) {
        if (!LOCAL_RULE_ID.test(s) && !FULL_RULE_ID.test(s)) { err(p, `${at} successor ${s} must be R<n> or BP-NNNN.R<n>`); continue; }
        const f = fullId(p.id, s);
        if (f === `${p.id}.${r.id}`) err(p, `${at} names itself as a successor`);
        else if (!known.has(f)) err(p, `${at} successor ${f} does not exist`);
      }
      if (r.reason === 'merged' && succ.length === 1 && (mergedInto.get(fullId(p.id, succ[0])) ?? 0) < 2)
        err(p, `${at} is merged into ${fullId(p.id, succ[0])}, but no other retired rule merges into it; use replaced`);
      const ams = r.amendments ?? [];
      if (!Array.isArray(ams)) { err(p, `${at} amendments must be a list`); continue; }
      let prev = r.retired_in;
      for (const a of ams) {
        if (!/^\d+\.\d+\.\d+$/.test(String(a?.in ?? ''))) { err(p, `${at} amendment needs in as x.y.z`); continue; }
        if (compareSemver(a.in, prev) <= 0) err(p, `${at} amendment ${a.in} must come after ${prev}`);
        if (compareSemver(a.in, p.version) > 0) err(p, `${at} amendment ${a.in} is later than version ${p.version}`);
        if (!String(a.note ?? '').trim()) err(p, `${at} amendment ${a.in} needs a note saying why`);
        if (!a.previous || !RETIRE_REASONS.includes(a.previous.reason) || !Array.isArray(a.previous.successors))
          err(p, `${at} amendment ${a.in} needs previous with the reason and successors it replaced`);
        prev = a.in;
      }
    }
  }
  issues.push(...lineageCycles(ps));
  return issues;
}

/**
 * Every successor chain must end at an active rule or a removal. A cycle (R3 -> R4 -> R3, across
 * practices too) would leave a historical reference with nowhere to resolve.
 */
export function lineageCycles(ps: RuleIdPractice[]): Issue[] {
  const edges = new Map<string, string[]>();
  const file = new Map<string, string>();
  for (const p of ps) for (const r of p.retired_rules ?? []) {
    const k = `${p.id}.${r.id}`;
    edges.set(k, (Array.isArray(r.successors) ? r.successors : []).filter((x) => LOCAL_RULE_ID.test(x) || FULL_RULE_ID.test(x)).map((x) => fullId(p.id, x)));
    file.set(k, p.file);
  }
  const issues: Issue[] = [];
  const state = new Map<string, 1 | 2>(); // 1 on the current path, 2 finished
  const reported = new Set<string>();
  const visit = (k: string, path: string[]) => {
    if (state.get(k) === 2) return;
    if (state.get(k) === 1) {
      const cycle = [...path.slice(path.indexOf(k)), k];
      const key = [...new Set(cycle)].sort().join();
      if (!reported.has(key)) {
        reported.add(key);
        issues.push({ level: 'error', code: 'E_RULE_LINEAGE_CYCLE', msg: `${cycle[0]} (${file.get(cycle[0])}): successors form a cycle: ${cycle.join(' -> ')}` });
      }
      return;
    }
    state.set(k, 1);
    for (const n of edges.get(k) ?? []) if (edges.has(n)) visit(n, [...path, k]);
    state.set(k, 2);
  };
  for (const k of [...edges.keys()].sort()) visit(k, []);
  return issues;
}

/** What the published rules.json says about one practice, enough to guard IDs across deploys. */
export interface PublishedRules {
  id: string;
  version: string;
  rules: { id?: string; digest: string }[];
  retired?: { id: string; retired_in?: string; reason?: string; successors?: string[]; amendments?: Amendment[] }[];
}

/**
 * Compare local IDs with the published index. A published ID must stay active or retired in the same
 * practice; a retired ID must stay retired; a new ID must be numbered above every published ID; retiring
 * an ID needs a major version; unchanged text keeps its ID across versions; a published retirement
 * record changes only by an appended amendment; and an ID whose text changed needs a new version.
 */
export function guardRuleIds(local: RuleIdPractice[], published: PublishedRules[]): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(local.map((p) => [p.id, p]));
  for (const pub of published) {
    const p = byId.get(pub.id);
    if (!p) continue; // the version guard reports a removed practice
    const err = (code: string, msg: string) => issues.push({ level: 'error', code, msg: `${pub.id}: ${msg}` });
    const pubActive = pub.rules.map((r) => r.id).filter((x): x is string => Boolean(x)).map((x) => x.replace(/^BP-\d{4}\./, ''));
    if (!pubActive.length) continue; // published before rule IDs existed
    const pubRetired = (pub.retired ?? []).map((r) => r.id.replace(/^BP-\d{4}\./, ''));
    const active = new Set(p.rule_ids ?? []);
    const retired = new Set((p.retired_rules ?? []).map((r) => r.id));
    const max = Math.max(...[...pubActive, ...pubRetired].map(ruleNumber));

    for (const r of pubActive) if (!active.has(r) && !retired.has(r))
      err('E_RULE_ID_DROPPED', `${pub.id}.${r} was published and is neither active nor retired; retire it instead of deleting it`);
    for (const r of pubRetired) if (!retired.has(r))
      err('E_RULE_ID_REUSED', `${pub.id}.${r} was published as retired and must stay retired`);

    // A published retirement record is history: it changes only by appending an amendment that
    // keeps the published reason and successors, in a later version.
    const localRetired = new Map((p.retired_rules ?? []).map((r) => [r.id, r]));
    for (const pr of pub.retired ?? []) {
      const id = pr.id.replace(/^BP-\d{4}\./, '');
      const lr = localRetired.get(id);
      if (!lr || pr.retired_in === undefined) continue;
      const at = `${pub.id}.${id}`;
      if (lr.retired_in !== pr.retired_in) err('E_RULE_RETIRED_CHANGED', `${at} was published as retired in ${pr.retired_in}; retired_in never changes`);
      const pubAms = pr.amendments ?? [];
      const locAms = lr.amendments ?? [];
      if (JSON.stringify(locAms.slice(0, pubAms.length).map((a) => ({ ...a, previous: lineageKey(pub.id, a.previous) })))
        !== JSON.stringify(pubAms.map((a) => ({ ...a, previous: lineageKey(pub.id, a.previous) }))))
        err('E_RULE_RETIRED_CHANGED', `${at} published amendments were changed or removed; amendments are append-only`);
      if (lineageKey(pub.id, lr) === lineageKey(pub.id, { reason: pr.reason ?? '', successors: pr.successors })) continue;
      const added = locAms.slice(pubAms.length);
      const last = added[added.length - 1];
      if (!last) { err('E_RULE_RETIRED_CHANGED', `${at} changed its reason or successors since ${pub.version} without an amendment recording the published values`); continue; }
      if (compareSemver(added[0].in, pub.version) <= 0)
        err('E_RULE_RETIRED_CHANGED', `${at} amendment ${added[0].in} must be in a version after the published ${pub.version}`);
      if (lineageKey(pub.id, added[0].previous) !== lineageKey(pub.id, { reason: pr.reason ?? '', successors: pr.successors }))
        err('E_RULE_RETIRED_CHANGED', `${at} amendment ${added[0].in} must record the published reason and successors as previous`);
    }
    for (const r of active) if (!pubActive.includes(r) && !pubRetired.includes(r) && ruleNumber(r) <= max)
      err('E_RULE_ID_REUSED', `${pub.id}.${r} is new but not numbered above R${max}; take R${max + 1}`);

    const newlyRetired = [...retired].filter((r) => pubActive.includes(r));
    if (newlyRetired.length && Number(p.version.split('.')[0]) <= Number(pub.version.split('.')[0]))
      err('E_RULE_RETIRED_NO_MAJOR', `retiring ${newlyRetired.join(', ')} removes or changes a rule; bump the major version (published ${pub.version})`);

    let texts: string[] = [];
    try { texts = parseRuleTexts(p.body).map((r) => r.digest); } catch { continue; }

    // Unchanged text keeps its ID at any version. When a digest is unique among the published rules
    // and among the local rules, the rule carrying it must still have the ID it was published with.
    // Repeated text cannot be matched this way and is left to review.
    const count = (xs: string[]) => xs.reduce((m, d) => m.set(d, (m.get(d) ?? 0) + 1), new Map<string, number>());
    const pubCount = count(pub.rules.map((r) => r.digest));
    const locCount = count(texts);
    const locId = new Map(texts.map((d, i) => [d, (p.rule_ids ?? [])[i]]));
    for (const r of pub.rules) {
      const was = r.id?.replace(/^BP-\d{4}\./, '');
      if (!was || pubCount.get(r.digest) !== 1 || locCount.get(r.digest) !== 1) continue;
      const now = locId.get(r.digest);
      if (now && now !== was)
        err('E_RULE_ID_REASSIGNED', `the unchanged text published as ${pub.id}.${was} now carries ${pub.id}.${now}; unchanged rules keep their ID`);
    }

    if (p.version === pub.version) {
      const now = new Map((p.rule_ids ?? []).map((r, i) => [r, texts[i]]));
      for (const r of pub.rules) {
        const local = r.id?.replace(/^BP-\d{4}\./, '');
        if (local && now.has(local) && now.get(local) !== r.digest)
          err('E_RULE_ID_REMAPPED', `${pub.id}.${local} now names different text at the same version ${pub.version}; bump the version or restore the ID's place`);
      }
    }
  }
  return issues;
}

export { ruleDigest };
