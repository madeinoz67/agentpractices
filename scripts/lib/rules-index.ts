// author: Stephen Eaton
// Builds rules.json: every practice's numbered rules with modality, text and a digest of the text (#331, phase 1).
// It is generated from the same `## Rules` parser the CLI lock uses, so the site and the lock cannot disagree.
import type { Practice } from './practices';
import { contentHash } from './version-guard';
import { mdUrl, pageUrl, type EmitOpts } from './emit';
import { parseRuleTexts, type Modality } from '../../packages/cli/src/lib/rules';

export const RULES_INDEX_VERSION = 1;

export interface IndexedRule {
  /** Position in `## Rules` at this practice version, from 1. Not stable across versions. */
  n: number;
  /** `BP-NNNN@x.y.z rN`: the rule reference, only meaningful at this version. */
  ref: string;
  modality: Modality;
  text: string;
  /** `sha256:` + SHA-256 of the normalised text; see the schema for the normalisation. */
  digest: string;
}
export interface RulesEntry {
  id: string;
  version: string;
  status: string;
  content_hash: string;
  url: string;
  md_url: string;
  rules: IndexedRule[];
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
  const practices = ps.map((p): RulesEntry => {
    let parsed;
    try { parsed = parseRuleTexts(p.body); } catch (e) { throw new Error(`${p.id}: ${(e as Error).message}`); }
    return {
      id: p.id,
      version: p.version,
      status: p.status,
      content_hash: contentHash(p),
      url: `${pageUrl(o.baseUrl, p.slug)}#rules`,
      md_url: mdUrl(o.baseUrl, p.slug),
      rules: parsed.map((r) => ({ n: r.n, ref: `${p.id}@${p.version} r${r.n}`, modality: r.modality, text: r.text, digest: r.digest })),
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
const SEMVER = '^\\d+\\.\\d+\\.\\d+$';

/** JSON Schema (2020-12) for rules.json, published beside it as rules.schema.json. */
export function rulesSchema(baseUrl: string) {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${baseUrl}rules.schema.json`,
    title: 'agentpractices.dev rules index',
    description:
      'Every practice\'s numbered rules at its current version. A rule is identified by practice ID, version and number; '
      + 'the number is a position and can change in a new version. digest is "sha256:" + the hex SHA-256 of the rule text after '
      + 'Unicode NFC normalisation, every run of whitespace replaced by one space, and trimming. Compare digests to tell whether '
      + 'a rule\'s text changed; an equal digest at a different number means the rule moved. A changed digest needs the rule '
      + 'reassessed: no identifier or digest makes earlier evidence valid for new text.',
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
          required: ['id', 'version', 'status', 'content_hash', 'url', 'md_url', 'rules'],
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
                required: ['n', 'ref', 'modality', 'text', 'digest'],
                properties: {
                  n: { type: 'integer', minimum: 1 },
                  ref: { type: 'string', pattern: '^BP-\\d{4}@\\d+\\.\\d+\\.\\d+ r\\d+$' },
                  modality: { enum: ['MUST', 'MUST NOT', 'SHOULD', 'SHOULD NOT', 'MAY'] },
                  text: { type: 'string', minLength: 1 },
                  digest: { type: 'string', pattern: SHA },
                },
              },
            },
          },
        },
      },
    },
  };
}
