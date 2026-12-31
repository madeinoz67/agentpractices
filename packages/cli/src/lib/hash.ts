// author: Stephen Eaton
// The canonical content identity of a practice. The site and the CLI share this one implementation:
// scripts/lib/version-guard.ts re-exports contentHash from here.
import { createHash } from 'node:crypto';

export interface HashableSource {
  title: string;
  url: string;
  note?: string;
}

/** One blueprint member (#399): a bare practice ID (selecting a blueprint locks the blueprint page
 *  only — the adopting repository lists each member in its own manifest, and its lock pins what
 *  that manifest selects), its build phase, whether the system needs it, and why it is there. */
export interface HashableComposesMember {
  id: string;
  phase: number;
  need: string;
  why: string;
}

/** One named slot of a blueprint: local to the blueprint, not a facet. */
export interface HashableComposes {
  slot: string;
  members: HashableComposesMember[];
}

export interface HashablePractice {
  title: string;
  description: string;
  domain: string;
  type: string;
  roles: string[];
  stage: string[];
  status: string;
  related: string[];
  superseded_by: string | null;
  sources: HashableSource[];
  /** Present only on a blueprint; included in the hash only when present, so no existing hash changes. */
  composes?: HashableComposes[];
  body: string;
}

/** CRLF → LF, trim trailing whitespace on every line, trim the whole string. */
export function normalize(s: string): string {
  return s.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim();
}

/** `sha256:` + SHA-256 of the parsed, normalized fields. Version and dates are excluded by design. */
export function contentHash(p: HashablePractice): string {
  const payload = {
    title: p.title,
    description: normalize(p.description),
    domain: p.domain,
    type: p.type,
    roles: p.roles,
    stage: p.stage,
    status: p.status,
    related: p.related,
    superseded_by: p.superseded_by,
    sources: p.sources.map((s) => ({ title: s.title, url: s.url, note: s.note })),
    // Rebuilt with fixed key order (like sources) so the YAML key order of a page never changes
    // its hash. Present only when the practice has one (#399): an absent composes changes nothing.
    ...(p.composes
      ? {
          composes: p.composes.map((c) => ({
            slot: c.slot,
            members: c.members.map((m) => ({ id: m.id, phase: m.phase, need: m.need, why: m.why })),
          })),
        }
      : {}),
    body: normalize(p.body),
  };
  return 'sha256:' + createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const obj = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(obj).sort().map((k) => [k, sortKeys(obj[k])]));
  }
  return value;
}

/** The lock format: keys sorted recursively, two-space indent, one trailing newline. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value), null, 2) + '\n';
}
