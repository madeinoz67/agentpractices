// author: Stephen Eaton
import { parse as parseYaml } from 'yaml';
import { IntegrityError } from './errors';
import type { HashableComposes, HashablePractice } from './hash';

export interface ParsedPractice extends HashablePractice {
  id: string;
  version: string;
  frontmatter: Record<string, unknown>;
}

const ID = /^BP-\d{4}$/;
const SEMVER = /^\d+\.\d+\.\d+$/;

/** The served `.md` is the source file verbatim, frontmatter included. */
export function parseMarkdown(raw: string): { data: Record<string, unknown>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!m) throw new IntegrityError('markdown has no YAML frontmatter');
  let data: unknown;
  try {
    data = parseYaml(m[1]);
  } catch (e) {
    throw new IntegrityError(`invalid YAML frontmatter: ${(e as Error).message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new IntegrityError('frontmatter is not a YAML mapping');
  }
  return { data: data as Record<string, unknown>, body: raw.slice(m[0].length) };
}

const asArray = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

/** Blueprint slots and members (#399); `undefined` when the page has no `composes`. */
const asComposes = (v: unknown): HashableComposes[] | undefined =>
  Array.isArray(v)
    ? v.map((c) => {
        const o = (c ?? {}) as Record<string, unknown>;
        return {
          slot: String(o.slot ?? ''),
          members: Array.isArray(o.members)
            ? o.members.map((m) => {
                const x = (m ?? {}) as Record<string, unknown>;
                return { id: String(x.id ?? ''), phase: Number(x.phase), need: String(x.need ?? ''), why: String(x.why ?? '') };
              })
            : [],
        };
      })
    : undefined;

export function practiceFromMarkdown(raw: string): ParsedPractice {
  const { data, body } = parseMarkdown(raw);
  const id = String(data.id ?? '');
  const version = String(data.version ?? '');
  if (!ID.test(id)) throw new IntegrityError(`frontmatter id ${JSON.stringify(data.id)} is not BP-NNNN`);
  if (!SEMVER.test(version)) throw new IntegrityError(`${id}: frontmatter version ${JSON.stringify(data.version)} is not semver`);

  const sources = Array.isArray(data.sources)
    ? data.sources.map((s) => {
        const o = (s ?? {}) as Record<string, unknown>;
        return {
          title: String(o.title ?? ''),
          url: String(o.url ?? ''),
          ...(o.note === undefined ? {} : { note: String(o.note) }),
        };
      })
    : [];
  const composes = asComposes(data.composes);

  return {
    id,
    version,
    frontmatter: data,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    domain: String(data.domain ?? ''),
    type: String(data.type ?? ''),
    roles: asArray(data.roles),
    stage: asArray(data.stage),
    status: String(data.status ?? ''),
    related: asArray(data.related),
    superseded_by: data.superseded_by == null ? null : String(data.superseded_by),
    sources,
    ...(composes === undefined ? {} : { composes }),
    body,
  };
}
