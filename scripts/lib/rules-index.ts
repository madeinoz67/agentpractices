// author: Stephen Eaton
// Builds rules.json: every practice's rules with permanent ID, modality, text and a digest of the text, plus
// every retired rule ID with its successors (#331, phases 1 and 2).
// It is generated from the same `## Rules` parser the CLI lock uses, so the site and the lock cannot disagree.
import type { Practice } from './practices';
import { contentHash } from './version-guard';
import { mdUrl, pageUrl, type EmitOpts } from './emit';
import { parseRuleTexts, type Modality } from '../../packages/cli/src/lib/rules';
import { fullId, type RetireReason } from './rule-ids';

export const RULES_INDEX_VERSION = 2;

export interface IndexedRule {
  /** Permanent ID, `BP-NNNN.R<n>`: stays with the rule across moves and wording changes, never reused. */
  id: string;
  status: 'active';
  /** Page URL with the rule's own anchor. */
  anchor: string;
  /** Retired IDs whose obligation this rule now carries (splits, merges, replacements). */
  predecessors: string[];
  /** Position in `## Rules` at this practice version, from 1. Not stable across versions. */
  n: number;
  /** `BP-NNNN@x.y.z rN`: the rule reference, only meaningful at this version. */
  ref: string;
  modality: Modality;
  text: string;
  /** `sha256:` + SHA-256 of the normalised text; equal digests mean equivalent text, not the same rule. */
  digest: string;
}
export interface RetiredEntry {
  id: string;
  status: 'retired';
  retired_in: string;
  reason: RetireReason;
  successors: string[];
  /** Corrections to this record, oldest first; each keeps the values it replaced. */
  amendments: { in: string; note: string; previous: { reason: RetireReason; successors: string[] } }[];
}
export interface RulesEntry {
  id: string;
  version: string;
  status: string;
  content_hash: string;
  url: string;
  md_url: string;
  rules: IndexedRule[];
  retired: RetiredEntry[];
}
export interface RulesIndex {
  $schema: string;
  version: number;
  generated: string;
  base_url: string;
  count: number;
  rule_count: number;
  practices: RulesEntry[];
}

/** Build the index. A practice whose `## Rules` cannot be parsed fails the build rather than being left out. */
export function buildRulesIndex(ps: Practice[], o: EmitOpts & { generated: string }): RulesIndex {
  // Predecessors are the inverse of every retired record's successors, across the corpus.
  const preds = new Map<string, string[]>();
  for (const p of ps) for (const r of p.retired_rules ?? []) for (const s of r.successors ?? []) {
    const k = fullId(p.id, s);
    preds.set(k, [...(preds.get(k) ?? []), `${p.id}.${r.id}`]);
  }
  const practices = ps.map((p): RulesEntry => {
    let parsed;
    try { parsed = parseRuleTexts(p.body); } catch (e) { throw new Error(`${p.id}: ${(e as Error).message}`); }
    if (p.rule_ids?.length !== parsed.length) throw new Error(`${p.id}: rule_ids lists ${p.rule_ids?.length ?? 0} IDs for ${parsed.length} rules`);
    const url = pageUrl(o.baseUrl, p.slug);
    return {
      id: p.id,
      version: p.version,
      status: p.status,
      content_hash: contentHash(p),
      url: `${url}#rules`,
      md_url: mdUrl(o.baseUrl, p.slug),
      rules: parsed.map((r, i) => {
        const id = `${p.id}.${p.rule_ids[i]}`;
        return {
          id, status: 'active' as const, anchor: `${url}#${p.rule_ids[i]}`, predecessors: preds.get(id) ?? [],
          n: r.n, ref: `${p.id}@${p.version} r${r.n}`, modality: r.modality, text: r.text, digest: r.digest,
        };
      }),
      retired: (p.retired_rules ?? []).map((r) => ({
        id: `${p.id}.${r.id}`, status: 'retired' as const, retired_in: r.retired_in, reason: r.reason,
        successors: r.successors.map((s) => fullId(p.id, s)),
        amendments: (r.amendments ?? []).map((a) => ({
          in: a.in, note: a.note, previous: { reason: a.previous.reason, successors: a.previous.successors.map((s) => fullId(p.id, s)) },
        })),
      })),
    };
  });
  return {
    $schema: `${o.baseUrl}rules.schema.json`,
    version: RULES_INDEX_VERSION,
    generated: o.generated,
    base_url: o.baseUrl,
    count: practices.length,
    rule_count: practices.reduce((a, p) => a + p.rules.length, 0),
    practices,
  };
}

const SHA = '^sha256:[0-9a-f]{64}$';
const RULE_ID = '^BP-\\d{4}\\.R[1-9]\\d*$';
const SEMVER = '^\\d+\\.\\d+\\.\\d+$';

/** JSON Schema (2020-12) for rules.json, published beside it as rules.schema.json. */
export function rulesSchema(baseUrl: string) {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${baseUrl}rules.schema.json`,
    title: 'agentpractices.dev rules index',
    description:
      'Every practice\'s rules at its current version, and every rule ID it has retired. id (BP-NNNN.R<n>) is permanent: it '
      + 'stays with a rule when the rule moves or its wording changes, and is never given to another rule. A retired ID '
      + 'resolves to its record and its successors. n and ref are positions at one version and can change. Stable identity '
      + 'does not make earlier evidence valid: compare digests. digest is "sha256:" + the hex SHA-256 of the rule text after '
      + 'Unicode NFC normalisation, every run of whitespace replaced by one space, and trimming. The text is the whole CommonMark '
      + 'list item without its number, lazy continuation lines included. A changed digest means the rule text changed and the '
      + 'rule needs reassessing. An equal digest establishes only equivalent normalised text: it may indicate a moved rule, '
      + 'but it does not establish identity, lineage or that earlier evidence still applies.',
    type: 'object',
    additionalProperties: false,
    required: ['$schema', 'version', 'generated', 'base_url', 'count', 'rule_count', 'practices'],
    properties: {
      $schema: { type: 'string' },
      version: { const: RULES_INDEX_VERSION },
      generated: { type: 'string' },
      base_url: { type: 'string' },
      count: { type: 'integer', minimum: 0 },
      rule_count: { type: 'integer', minimum: 0 },
      practices: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'version', 'status', 'content_hash', 'url', 'md_url', 'rules', 'retired'],
          properties: {
            id: { type: 'string', pattern: '^BP-\\d{4}$' },
            version: { type: 'string', pattern: SEMVER },
            status: { enum: ['draft', 'adopted', 'deprecated'] },
            content_hash: { type: 'string', pattern: SHA },
            url: { type: 'string' },
            md_url: { type: 'string' },
            rules: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'status', 'anchor', 'predecessors', 'n', 'ref', 'modality', 'text', 'digest'],
                properties: {
                  id: { type: 'string', pattern: RULE_ID },
                  status: { const: 'active' },
                  anchor: { type: 'string' },
                  predecessors: { type: 'array', items: { type: 'string', pattern: RULE_ID } },
                  n: { type: 'integer', minimum: 1 },
                  ref: { type: 'string', pattern: '^BP-\\d{4}@\\d+\\.\\d+\\.\\d+ r\\d+$' },
                  modality: { enum: ['MUST', 'MUST NOT', 'SHOULD', 'SHOULD NOT', 'MAY'] },
                  text: { type: 'string', minLength: 1 },
                  digest: { type: 'string', pattern: SHA },
                },
              },
            },
            retired: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'status', 'retired_in', 'reason', 'successors', 'amendments'],
                properties: {
                  id: { type: 'string', pattern: RULE_ID },
                  status: { const: 'retired' },
                  retired_in: { type: 'string', pattern: SEMVER },
                  reason: { enum: ['split', 'merged', 'replaced', 'removed'] },
                  successors: { type: 'array', items: { type: 'string', pattern: RULE_ID } },
                  amendments: {
                    type: 'array',
                    items: {
                      type: 'object',
                      additionalProperties: false,
                      required: ['in', 'note', 'previous'],
                      properties: {
                        in: { type: 'string', pattern: SEMVER },
                        note: { type: 'string', minLength: 1 },
                        previous: {
                          type: 'object',
                          additionalProperties: false,
                          required: ['reason', 'successors'],
                          properties: {
                            reason: { enum: ['split', 'merged', 'replaced', 'removed'] },
                            successors: { type: 'array', items: { type: 'string', pattern: RULE_ID } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

interface CatalogLike { practices: { id: string; version: string; content_hash: string }[] }

/**
 * Check a served rules.json against the served catalog.json and rules.schema.json. Returns the problems;
 * an empty list means the index describes exactly the catalogued practices at the same versions and content.
 */
export function rulesIndexIssues(cat: CatalogLike, idx: Partial<RulesIndex>, schema: { $id?: unknown } | null): string[] {
  const out: string[] = [];
  if (!schema) out.push('rules.schema.json is missing or not JSON');
  else if (typeof schema.$id !== 'string' || !schema.$id.endsWith('rules.schema.json')) out.push('rules.schema.json has no matching $id');
  else if (idx.$schema !== schema.$id) out.push(`rules.json $schema ${String(idx.$schema)} is not ${schema.$id}`);
  if (idx.version !== RULES_INDEX_VERSION) out.push(`rules.json version ${String(idx.version)} is not ${RULES_INDEX_VERSION}`);
  const ps = Array.isArray(idx.practices) ? idx.practices : [];
  if (!Array.isArray(idx.practices)) out.push('rules.json has no practices array');
  if (idx.count !== ps.length) out.push(`rules.json count ${String(idx.count)} does not match its ${ps.length} practices`);
  const total = ps.reduce((a, p) => a + (Array.isArray(p.rules) ? p.rules.length : 0), 0);
  if (idx.rule_count !== total) out.push(`rules.json rule_count ${String(idx.rule_count)} does not match its ${total} rules`);

  const byId = new Map<string, RulesEntry>();
  for (const p of ps) {
    if (byId.has(p.id)) out.push(`rules.json lists ${p.id} twice`);
    byId.set(p.id, p);
    const rules = Array.isArray(p.rules) ? p.rules : [];
    if (!rules.length) out.push(`rules.json ${p.id} has no rules`);
    rules.forEach((r, i) => { if (r.n !== i + 1) out.push(`rules.json ${p.id} rule at position ${i + 1} is numbered ${r.n}`); });
  }
  const ruleIds = new Set<string>();
  for (const p of ps) for (const r of [...(Array.isArray(p.rules) ? p.rules : []), ...(Array.isArray(p.retired) ? p.retired : [])]) {
    if (!r.id) { out.push(`rules.json ${p.id} has a rule with no id`); continue; }
    if (ruleIds.has(r.id)) out.push(`rules.json lists rule ${r.id} twice`);
    ruleIds.add(r.id);
  }
  const catIds = new Set(cat.practices.map((c) => c.id));
  for (const c of cat.practices) {
    const p = byId.get(c.id);
    if (!p) { out.push(`rules.json is missing ${c.id}`); continue; }
    if (p.version !== c.version) out.push(`rules.json ${c.id} is ${p.version}; catalog.json says ${c.version}`);
    if (p.content_hash !== c.content_hash) out.push(`rules.json ${c.id} content_hash differs from catalog.json`);
  }
  for (const id of byId.keys()) if (!catIds.has(id)) out.push(`rules.json lists ${id}, which catalog.json does not`);
  return out;
}
