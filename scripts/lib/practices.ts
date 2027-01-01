// author: Stephen Eaton
// Load practice pages (Markdown with an `id` in frontmatter) and validate them against the taxonomy.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import matter from 'gray-matter';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { dirOf, slugify, type Issue, type Taxonomy } from './taxonomy';
import { parseRuleTexts } from '../../packages/cli/src/lib/rules';
import type { RetiredRule } from './rule-ids';

/** One cited source. `note` says why the source matters to this practice's rules; it is required. */
export interface Source { title: string; url: string; note: string }
/** One blueprint member (#399): a bare practice ID. Selecting a blueprint locks the blueprint page
 * only; the adopting repository lists each member in its own manifest, and its lock pins what that
 * manifest selects. Installing the members automatically is the `select.blueprints` follow-up. */
export interface ComposesMember { id: string; phase: number; need: string; why: string }
/** One named slot of a blueprint; slot names are local to the blueprint and are not a facet. */
export interface Composes { slot: string; members: ComposesMember[] }
export interface Practice {
  id: string;
  title: string;
  description: string;
  domain: string;
  type: string;
  roles: string[];
  stage: string[];
  status: string;
  version: string;
  updated: string;
  /** Date the page was last checked against its sources and current practice. */
  reviewed: string;
  /** Date by which the page must be reviewed again. */
  review_by: string;
  related: string[];
  superseded_by: string | null;
  sources: Source[];
  /** Present only on a blueprint: the slots and members it assembles (#399). */
  composes?: Composes[];
  /** #403: member ID → the member version this blueprint's review covered. Blueprint only;
   *  review metadata like `reviewed` and `review_by`, so excluded from content_hash. */
  reviewed_members?: Record<string, unknown>;
  /** One permanent ID per rule, in rule order (`R<n>`); see scripts/lib/rule-ids.ts. */
  rule_ids: string[];
  /** Every rule ID this practice has retired, with what replaced it. */
  retired_rules: RetiredRule[];
  file: string;
  slug: string;
  body: string;
}

export const PRACTICE_ID = /^BP-\d{4}$/;
const REQUIRED = ['title', 'description', 'domain', 'type', 'roles', 'stage', 'status', 'version', 'updated', 'reviewed', 'review_by'] as const;
const MAX_REVIEW_DAYS = 366;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
/**
 * True when `s` is a real calendar day written YYYY-MM-DD. The regex alone lets `2026-13-45`
 * through, and `Date.parse` alone rolls `2026-02-31` into March, so both are needed: the
 * round-trip back to ISO is what proves the day exists.
 */
const isIsoDay = (s: string): boolean => {
  if (!ISO_DAY.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
};
/** Epoch milliseconds for a real day, else null. */
const dayValue = (s: string): number | null => (isIsoDay(s) ? Date.parse(`${s}T00:00:00Z`) : null);
/**
 * Chronological order of two day strings, and never NaN. Both sides are compared as timestamps
 * when both are real days; anything else — a caller's odd `today`, a malformed page value — falls
 * back to code-unit order rather than silently turning the rule off, which is what a NaN
 * comparison would do.
 */
const cmpDays = (a: string, b: string): number => {
  const x = dayValue(a), y = dayValue(b);
  return x !== null && y !== null ? x - y : a < b ? -1 : a > b ? 1 : 0;
};
/** True when both values are real days and `a` falls strictly after `b`. */
const isAfter = (a: string, b: string): boolean => isIsoDay(a) && isIsoDay(b) && cmpDays(a, b) > 0;

const SEMVER = /^\d+\.\d+\.\d+$/;
/** Order of two x.y.z versions; 0 when either side is not one (the carrier is reported elsewhere). */
const cmpSemver = (a: string, b: string): number => {
  if (!SEMVER.test(a) || !SEMVER.test(b)) return 0;
  const [x1, y1, z1] = a.split('.').map(Number), [x2, y2, z2] = b.split('.').map(Number);
  return x1 !== x2 ? x1 - x2 : y1 !== y2 ? y1 - y2 : z1 - z2;
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.mdx?$/.test(n) ? [p] : [];
  });
}

const isoDate = (v: unknown): string => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v));

/**
 * One YAML parser for the site and the CLI (#399 review): gray-matter's default engine is
 * js-yaml (YAML 1.1), while packages/cli/src/lib/frontmatter.ts uses the `yaml` package
 * (YAML 1.2 core). The two disagree on scalars such as `12:30`, `010` and bare dates, and
 * contentHash must not depend on which parser read the page — so every frontmatter read on
 * the site goes through the same engine the CLI uses. Dates arrive as strings under it;
 * isoDate() above accepts either shape.
 */
const yamlEngine = { yaml: { parse: (s: string) => parseYaml(s), stringify: (o: unknown) => stringifyYaml(o) } };
// CRLF is normalised before parsing: gray-matter hands the engine the frontmatter with the last
// value's trailing \r still on it, the `yaml` package keeps that \r in the value, and the CLI's
// own extraction drops it — so the same CRLF page would hash differently on each side. The body
// is normalised here too; contentHash normalises it again, so LF pages are unaffected.
const readFrontmatter = (raw: string) => matter(raw.replace(/\r\n?/g, '\n'), { engines: yamlEngine });

export function loadPractices(dir: string): Practice[] {
  const out: Practice[] = [];
  for (const file of walk(dir).sort()) {
    const { data, content } = readFrontmatter(readFileSync(file, 'utf8'));
    if (!data.id) continue;
    out.push({
      id: String(data.id), title: data.title ?? '', description: data.description ?? '',
      domain: data.domain ?? '', type: data.type ?? '', roles: data.roles ?? [], stage: data.stage ?? [],
      status: data.status ?? '', version: data.version ? String(data.version) : '', updated: isoDate(data.updated),
      reviewed: isoDate(data.reviewed), review_by: isoDate(data.review_by),
      related: data.related ?? [], superseded_by: data.superseded_by ?? null, sources: data.sources ?? [],
      ...(data.composes === undefined
        ? {}
        : {
            composes: Array.isArray(data.composes)
              ? (data.composes as Record<string, unknown>[]).map((c) => ({
                  slot: String(c?.slot ?? ''),
                  members: Array.isArray(c?.members)
                    ? (c.members as Record<string, unknown>[]).map((m) => ({
                        id: String(m?.id ?? ''), phase: Number(m?.phase), need: String(m?.need ?? ''), why: String(m?.why ?? ''),
                      }))
                    : [],
                }))
              : (data.composes as unknown as Composes[]), // not a list: kept raw so check reports it (E_COMPOSES_LIST)
          }),
      ...(data.reviewed_members === undefined
        ? {}
        : {
            reviewed_members: data.reviewed_members && typeof data.reviewed_members === 'object' && !Array.isArray(data.reviewed_members)
              ? (data.reviewed_members as Record<string, unknown>)
              : (data.reviewed_members as unknown as Record<string, unknown>), // not a map: kept raw so check reports it (E_REVIEWED_MEMBERS_MAP)
          }),
      rule_ids: Array.isArray(data.rule_ids) ? data.rule_ids.map(String) : [],
      retired_rules: Array.isArray(data.retired_rules)
        ? data.retired_rules.map((r: Record<string, unknown>) => ({ ...r, id: String(r.id), retired_in: String(r.retired_in ?? ''), successors: Array.isArray(r.successors) ? r.successors.map(String) : r.successors }))
        : [],
      file, slug: relative(dir, file).replace(/\\/g, '/').replace(/\.mdx?$/, '').replace(/\/index$/, ''), body: content,
    });
  }
  return out;
}

/** Markdown files inside a domain folder that lack an `id` would silently drop out of catalog.json and llms.txt. */
export function findUnidentified(dir: string, t: Taxonomy): Issue[] {
  const domainDirs = t.concepts.filter((c) => !c.broader).map((c) => slugify(c.label) + '/');
  return walk(dir).sort().flatMap((file) => {
    const rel = relative(dir, file).replace(/\\/g, '/');
    if (!domainDirs.some((d) => rel.startsWith(d)) || readFrontmatter(readFileSync(file, 'utf8')).data.id) return [];
    return [{ level: 'error' as const, code: 'E_NOID', msg: `${file}: page inside a domain folder has no practice id` }];
  });
}

export function validatePractices(ps: Practice[], t: Taxonomy, opts: { checkPath?: boolean; today?: string } = {}): Issue[] {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const issues: Issue[] = [];
  const err = (code: string, p: Practice, msg: string) => issues.push({ level: 'error', code, msg: `${p.id} (${p.file}): ${msg}` });
  const ids = new Map<string, number>();
  for (const p of ps) ids.set(p.id, (ids.get(p.id) ?? 0) + 1);
  const byId = new Map(ps.map((p) => [p.id, p]));
  const facet = (name: string) => new Set((t.facets[name] ?? []).map((f) => f.id));
  const [types, roles, stages, statuses] = ['type', 'role', 'stage', 'status'].map(facet);

  for (const p of ps) {
    if (!PRACTICE_ID.test(p.id)) err('E_IDFMT', p, 'id must match BP-NNNN');
    if ((ids.get(p.id) ?? 0) > 1) err('E_DUPID', p, 'duplicate practice id');
    for (const k of REQUIRED) {
      const v = p[k];
      if (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim()) err('E_REQ', p, `missing ${k}`);
    }
    const c = t.byId.get(p.domain);
    if (p.domain && !c) err('E_DOMAIN', p, `unknown domain ${p.domain}`);
    else if (c?.status === 'deprecated') err('E_DOMAIN_DEPREC', p, `domain ${p.domain} is deprecated; use ${c.replaced_by}`);
    if (p.type && !types.has(p.type)) err('E_FACET', p, `bad type ${p.type}`);
    for (const r of p.roles) if (!roles.has(r)) err('E_FACET', p, `bad role ${r}`);
    for (const s of p.stage) if (!stages.has(s)) err('E_FACET', p, `bad stage ${s}`);
    if (p.status && !statuses.has(p.status)) err('E_FACET', p, `bad status ${p.status}`);
    for (const r of p.related) if (!ids.has(r)) err('E_REL', p, `related ${r} not found`);
    if (p.status === 'deprecated' && !(p.superseded_by && ids.has(p.superseded_by)))
      err('E_SUPER', p, 'deprecated practice needs a valid superseded_by');
    // Blueprints (#399): a blueprint owns only the rules that hold between its members, so these
    // checks guard the seams — every member is a real, non-deprecated practice that is not itself
    // a blueprint, cited once, and a required member is not still draft when the blueprint is adopted.
    if (p.composes !== undefined && !Array.isArray(p.composes)) err('E_COMPOSES_LIST', p, 'composes must be a list of slots');
    const slots = Array.isArray(p.composes) ? p.composes : [];
    if (p.composes !== undefined && p.type !== 'blueprint') err('E_COMPOSES_TYPE', p, 'composes is only for type blueprint');
    if (p.type === 'blueprint' && !slots.length) err('E_COMPOSES_EMPTY', p, 'a blueprint needs composes with at least one slot and member');
    const slotNames = new Set<string>();
    const cited = new Set<string>();
    for (const s of slots) {
      if (!String(s?.slot ?? '').trim() || !s?.members?.length) err('E_COMPOSES_SLOT', p, 'each composes slot needs a name and at least one member');
      else if (slotNames.has(s.slot)) err('E_COMPOSES_SLOT_DUP', p, `duplicate composes slot ${s.slot} in one blueprint`);
      if (s?.slot) slotNames.add(s.slot);
      for (const m of s?.members ?? []) {
        if (!Number.isInteger(m?.phase) || (m?.phase ?? 0) < 1) err('E_COMPOSES_PHASE', p, `member ${m?.id || '(no id)'} phase must be a positive integer`);
        if (m?.need !== 'required' && m?.need !== 'optional') err('E_COMPOSES_NEED', p, `member ${m?.id || '(no id)'} need must be required or optional`);
        if (!String(m?.why ?? '').trim()) err('E_COMPOSES_WHY', p, `member ${m?.id || '(no id)'} needs a why that records its reason`);
        const member = byId.get(m?.id ?? '');
        if (!member) { err('E_COMPOSES_MEMBER', p, `composes member ${m?.id || '(no id)'} is not a practice in this corpus`); continue; }
        if (cited.has(m.id)) err('E_COMPOSES_DUP', p, `composes member ${m.id} appears more than once`);
        cited.add(m.id);
        if (member.status === 'deprecated') err('E_COMPOSES_MEMBER_DEPRECATED', p, `composes member ${m.id} has status deprecated`);
        if (member.type === 'blueprint') err('E_COMPOSES_MEMBER_BLUEPRINT', p, m.id === p.id
          ? `composes member ${m.id} is this blueprint itself; a blueprint cannot list itself`
          : `composes member ${m.id} is a blueprint; a blueprint cannot nest another blueprint`);
        if (p.status === 'adopted' && m.need === 'required' && member.status === 'draft')
          err('E_COMPOSES_ADOPTED_DRAFT', p, `status adopted while required member ${m.id} has status draft`);
        // The closest signal to "a member had a major bump since the last review" (#399 decision 7):
        // any member change after the blueprint's reviewed date asks for a fresh review. A change
        // made on the review date itself is not reported (the comparison is strict). Both sides are
        // compared as dates, and only when both are real ones — a malformed `updated` is reported
        // by E_UPDATED on the member itself, and must not produce a stale warning here (#404).
        // #403: when reviewed_members is present, the major-bump comparison below replaces this
        // approximation; the date warning stands only for a blueprint that records no versions.
        if (p.reviewed_members === undefined && isAfter(member.updated, p.reviewed))
          issues.push({ level: 'warn', code: 'W_COMPOSES_STALE', msg: `${p.id} (${p.file}): member ${m.id} updated ${member.updated} after this blueprint was reviewed ${p.reviewed}; re-review the blueprint against the member's changes` });
      }
    }
    // #403: the member versions a blueprint's review covered. Review metadata, like `reviewed`
    // and `review_by`: kept out of content_hash, and required only once a blueprint is adopted —
    // adoption is the claim that the assembly was checked, which must name what it checked.
    const rm = p.reviewed_members;
    if (rm !== undefined && p.type !== 'blueprint') err('E_REVIEWED_MEMBERS_TYPE', p, 'reviewed_members is only for type blueprint');
    if (rm !== undefined && (rm === null || typeof rm !== 'object' || Array.isArray(rm)))
      err('E_REVIEWED_MEMBERS_MAP', p, 'reviewed_members must be a map of member ID to version');
    else if (rm !== undefined) {
      for (const [id, v] of Object.entries(rm)) {
        if (!cited.has(id)) { err('E_REVIEWED_MEMBERS_MEMBER', p, `reviewed_members key ${id} is not a member of this blueprint`); continue; }
        const recorded = String(v ?? '');
        if (!SEMVER.test(recorded)) { err('E_REVIEWED_MEMBERS_VERSION', p, `reviewed_members ${id} version ${recorded} must be written x.y.z`); continue; }
        const current = byId.get(id)?.version ?? '';
        // A recorded version newer than the member's current one is a record of a review that
        // cannot have happened; an older major is the re-review ask.
        if (cmpSemver(recorded, current) > 0) err('E_REVIEWED_MEMBERS_FUTURE', p, `reviewed_members ${id} version ${recorded} is newer than the member's current ${current}`);
        else if (SEMVER.test(current) && Number(recorded.split('.')[0]) < Number(current.split('.')[0]))
          issues.push({ level: 'warn', code: 'W_REVIEWED_MEMBERS_MAJOR', msg: `${p.id} (${p.file}): member ${id} had a major bump since the review (reviewed against ${recorded}, now ${current}); re-review the blueprint against ${id}'s changes` });
      }
      for (const id of cited) if (!(id in rm)) err('E_REVIEWED_MEMBERS_MISSING', p, `reviewed_members is missing member ${id}`);
    }
    if (p.type === 'blueprint' && p.status === 'adopted' && rm === undefined)
      err('E_REVIEWED_MEMBERS_REQUIRED', p, 'status adopted needs reviewed_members recording the member versions the review covered');
    if (opts.checkPath && c && !p.slug.startsWith(dirOf(t, p.domain) + '/'))
      err('E_PATH', p, `must live under ${dirOf(t, p.domain)}/ to match its domain`);
    if (!/^[a-z0-9-]+$/.test(p.slug.split('/').pop() ?? ''))
      err('E_SLUG', p, 'file name must be lower-case kebab-case (a-z, 0-9, -) so catalog URLs match site URLs');
    if (!/^##\s+Rules\b/m.test(p.body)) err('E_RULES', p, 'body must contain a "## Rules" section');
    // The same parser feeds rules.json and the CLI lock, so a rule it cannot read fails here first.
    else try { parseRuleTexts(p.body); } catch (e) { err('E_RULES', p, `rules cannot be indexed: ${(e as Error).message}`); }
    if (!/\*\*MUST\b/.test(p.body)) err('E_NORMATIVE', p, 'body must state at least one **MUST** rule');
    // `updated` is the page's own change date, and the review rule and the blueprint staleness
    // warning both read it, so it is held to the same ISO-day contract as `reviewed` and
    // `review_by` (#404). A blank value is already reported by E_REQ, so it is skipped here.
    if (String(p.updated ?? '').trim() && !isIsoDay(p.updated)) err('E_UPDATED', p, `updated ${p.updated} must be a real date written YYYY-MM-DD`);
    if (p.reviewed && p.review_by) {
      const rev = (msg: string) => err('E_REVIEW', p, msg);
      if (!isIsoDay(p.reviewed) || !isIsoDay(p.review_by)) rev('reviewed and review_by must be real dates written YYYY-MM-DD');
      else {
        if (cmpDays(p.review_by, p.reviewed) <= 0) rev(`review_by ${p.review_by} must be after reviewed ${p.reviewed}`);
        if (cmpDays(p.reviewed, today) > 0) rev(`reviewed ${p.reviewed} is in the future`);
        if (days(p.reviewed, p.review_by) > MAX_REVIEW_DAYS) rev(`review_by is more than 12 months after reviewed`);
        if (isAfter(p.updated, p.reviewed)) rev(`updated ${p.updated} after reviewed ${p.reviewed}; changing a page counts as reviewing it`);
        if (cmpDays(p.review_by, today) < 0) issues.push({ level: 'warn', code: 'W_REVIEW_DUE', msg: `${p.id} (${p.file}): review was due ${p.review_by}` });
      }
    }
    for (const s of p.sources) {
      if (!/^https?:\/\//i.test(String(s?.url ?? '')))
        err('E_SOURCE', p, `source "${s?.title ?? ''}" needs an http:// or https:// url`);
      const note = String(s?.note ?? '').trim();
      if (!note) err('E_SOURCE_NOTE', p, `source "${s?.title ?? ''}" needs a note that says why it matters to the rules`);
      else if (/^TODO\b/i.test(note)) err('E_SOURCE_NOTE', p, `source "${s?.title ?? ''}" still has a TODO note; say why the source matters`);
    }
  }
  return issues;
}

/** The page contract published at /how-agents-use-this-site/: these sections, in this order. */
export const TEMPLATE_SECTIONS = ['Rules', 'When to apply', 'Procedure', 'Examples', 'Anti-patterns', 'Checklist'] as const;
/** Sections every page carries whatever its type; Procedure only belongs on a procedure. */
const ALWAYS_SECTIONS = ['Rules', 'When to apply', 'Examples', 'Anti-patterns', 'Checklist'] as const;

/** Level-2 headings in the order they appear. */
export const headings = (body: string) => [...body.matchAll(/^##[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1].trim());

/**
 * Template conformance, reported as warnings: the site tells agents every practice uses the same
 * sections in the same order, so a page that breaks that promise is reported rather than assumed.
 * Rules has its own error (E_RULES); a missing section is a warning because a page may legitimately
 * omit one that does not apply, and Procedure belongs only on a procedure.
 */
export function sectionIssues(p: Pick<Practice, 'id' | 'file' | 'type' | 'body'>): Issue[] {
  const issues: Issue[] = [];
  const hs = headings(p.body);
  const warn = (code: string, msg: string) => issues.push({ level: 'warn', code, msg: `${p.id} (${p.file}): ${msg}` });

  let last: { name: string; at: number } | null = null;
  for (const name of TEMPLATE_SECTIONS) {
    const at = hs.indexOf(name);
    if (at < 0) continue;
    if (last && at < last.at) warn('W_SECTION_ORDER', `"## ${name}" comes before "## ${last.name}"; the order is ${TEMPLATE_SECTIONS.join(', ')}`);
    last = { name, at };
  }
  const required = p.type === 'procedure' ? [...ALWAYS_SECTIONS, 'Procedure'] : ALWAYS_SECTIONS;
  for (const name of required) if (!hs.includes(name)) warn('W_SECTION_MISSING', `missing "## ${name}"`);
  return issues;
}

export interface CoverageException { id: string; reason: string; owner: string }

/**
 * Every active leaf domain carries an active practice, or a recorded exception (BP-0014 rules 2 to 6).
 * An exception that is no longer needed is a failure, so the record cannot rot.
 */
export function coverageIssues(ps: Practice[], t: Taxonomy, exceptions: CoverageException[] = []): Issue[] {
  const issues: Issue[] = [];
  const parents = new Set(t.concepts.filter((c) => c.broader).map((c) => c.broader!));
  const leaves = t.concepts.filter((c) => c.status !== 'deprecated' && !parents.has(c.id));
  const covered = new Set(ps.filter((p) => p.status !== 'deprecated').map((p) => p.domain));
  const known = new Set(leaves.map((c) => c.id));
  for (const c of leaves)
    if (!covered.has(c.id) && !exceptions.some((e) => e.id === c.id && e.reason?.trim() && e.owner?.trim()))
      issues.push({ level: 'error', code: 'E_COVERAGE', msg: `${c.id}: no active practice; add one, or record an exception in taxonomy/exceptions.yaml` });
  for (const e of exceptions) {
    if (!known.has(e.id)) issues.push({ level: 'error', code: 'E_COVERAGE_EXCEPTION', msg: `${e.id} is not an active leaf domain; remove the exception` });
    else if (covered.has(e.id)) issues.push({ level: 'error', code: 'E_COVERAGE_STALE', msg: `${e.id} now has an active practice; remove the exception` });
    if (!e.reason?.trim() || !e.owner?.trim()) issues.push({ level: 'error', code: 'E_COVERAGE_EXCEPTION', msg: `${e.id} exception needs a reason and an owner` });
  }
  return issues;
}

export interface SeeAlsoItem { id: string; title: string; slug: string }
/** Related practices for the "See also" block: declared `related` first, then practices that list this one. */
export function seeAlso(p: Pick<Practice, 'id' | 'related'>, all: Pick<Practice, 'id' | 'title' | 'slug' | 'related'>[]): SeeAlsoItem[] {
  const byId = new Map(all.map((x) => [x.id, x]));
  const ids = [...p.related, ...all.filter((x) => x.related.includes(p.id)).map((x) => x.id)];
  const seen = new Set<string>([p.id]);
  const out: SeeAlsoItem[] = [];
  for (const id of ids) {
    const x = byId.get(id);
    if (!x || seen.has(id)) continue;
    seen.add(id);
    out.push({ id: x.id, title: x.title, slug: x.slug });
  }
  return out;
}

export interface BlueprintMemberRow {
  phase: number;
  id: string;
  title: string;
  slug: string;
  need: string;
  status: string;
  why: string;
}
export interface BlueprintSlotRows { slot: string; members: BlueprintMemberRow[] }
/**
 * The members a blueprint assembles, resolved against the corpus the page is rendered from (#405):
 * one entry per slot, in frontmatter order, and each member resolved to its own page, title and
 * status from the same loaded practices `catalog.json` is built from (scripts/lib/emit.ts), so a
 * page and the catalogue cannot disagree. A member ID that is not in the corpus is skipped, as
 * `seeAlso` skips an unknown related ID: `bun run check` already reports it as E_COMPOSES_MEMBER,
 * so the skip is a safety net, not the place the error surfaces. A slot whose every member is
 * unknown is dropped rather than rendered as an empty table.
 */
export function blueprintMembers(
  p: Pick<Practice, 'id' | 'composes'>,
  all: Pick<Practice, 'id' | 'title' | 'slug' | 'status'>[],
): BlueprintSlotRows[] {
  const byId = new Map(all.map((x) => [x.id, x]));
  const out: BlueprintSlotRows[] = [];
  for (const slot of p.composes ?? []) {
    const members: BlueprintMemberRow[] = [];
    for (const m of slot.members ?? []) {
      const member = byId.get(m.id);
      if (!member) continue;
      members.push({ phase: m.phase, id: member.id, title: member.title, slug: member.slug, need: m.need, status: member.status, why: m.why });
    }
    if (members.length) out.push({ slot: slot.slot, members });
  }
  return out;
}

export interface SourceLink { title: string; url: string; host: string; note: string }
/** Sources to show on a practice page: http(s) only, in the order the page lists them. */
export function sourceLinks(sources: Source[] | undefined): SourceLink[] {
  const out: SourceLink[] = [];
  for (const s of sources ?? []) {
    let u: URL;
    try { u = new URL(s.url); } catch { continue; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    out.push({ title: s.title, url: s.url, host: u.hostname.replace(/^www\./, ''), note: String(s.note ?? '').trim() });
  }
  return out;
}
