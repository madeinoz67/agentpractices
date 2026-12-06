// author: Stephen Eaton
// The canonical content identity of a practice. The site and the CLI share this one implementation:
// scripts/lib/version-guard.ts re-exports contentHash from here.
import { createHash } from 'node:crypto';

export interface HashableSource {
  title: string;
  url: string;
  note?: string;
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
