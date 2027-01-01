// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalJson, contentHash, sha256Hex, type HashablePractice } from '../src/lib/hash';
import { practiceFromMarkdown } from '../src/lib/frontmatter';

const SNAP = join(import.meta.dir, 'fixtures/snapshot');

const base: HashablePractice = {
  title: 'Title',
  description: 'A description.',
  domain: 'D.SWE.CLI',
  type: 'guideline',
  roles: ['implementer'],
  stage: ['build'],
  status: 'draft',
  related: [],
  superseded_by: null,
  sources: [{ title: 'Source', url: 'https://example.test', note: 'Why' }],
  body: '\n## Rules\n\n1. **MUST** do the thing.\n',
};

describe('contentHash', () => {
  test('CRLF and trailing spaces normalize to the same hash', () => {
    const a = contentHash({ ...base, body: 'line 1\nline 2\n' });
    const b = contentHash({ ...base, body: 'line 1  \r\nline 2\r\n' });
    expect(a).toBe(b);
  });

  test('a change to any hashed field changes the hash', () => {
    const h = contentHash(base);
    const patches: Array<Partial<HashablePractice>> = [
      { body: base.body + '2. **MUST** more.\n' },
      { description: 'Another description.' },
      { roles: ['reviewer'] },
      { status: 'adopted' },
      { related: ['BP-0002'] },
      { superseded_by: 'BP-0002' },
      { sources: [{ title: 'Source', url: 'https://example.test', note: 'Different' }] },
    ];
    for (const patch of patches) expect(contentHash({ ...base, ...patch })).not.toBe(h);
  });

  test('version and dates are not part of the hash', () => {
    const h = contentHash(base);
    const withMetadata = {
      ...base,
      version: '9.9.9',
      updated: '2020-01-01',
      reviewed: '2020-01-01',
      review_by: '2099-01-01',
    } as unknown as HashablePractice;
    expect(contentHash(withMetadata)).toBe(h);
  });

  test('composes is hashed when present and changes the hash (#399)', () => {
    const composes = [{ slot: 'check', members: [{ id: 'BP-0002', phase: 1, need: 'required', why: 'the controller decides done' }] }];
    const withComposes = { ...base, composes } as HashablePractice;
    expect(contentHash(withComposes)).not.toBe(contentHash(base));
    // A membership change changes the hash, so a blueprint cannot drift silently.
    const changed = { ...base, composes: [{ slot: 'check', members: [{ ...composes[0].members[0], why: 'a different reason' }] }] } as HashablePractice;
    expect(contentHash(changed)).not.toBe(contentHash(withComposes));
  });

  test('the composes key order of the page does not change the hash', () => {
    const withComposes = { ...base, composes: [{ slot: 'check', members: [{ id: 'BP-0002', phase: 1, need: 'required', why: 'w' }] }] } as HashablePractice;
    const reordered = { ...base, composes: [{ members: [{ why: 'w', need: 'required', phase: 1, id: 'BP-0002' }], slot: 'check' }] } as unknown as HashablePractice;
    expect(contentHash(reordered)).toBe(contentHash(withComposes));
  });

  test('sha256Hex is the standard digest', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('canonicalJson', () => {
  test('sorts nested keys and ends with one newline', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1\n}\n');
  });
});

describe('frozen snapshot hashes', () => {
  const catalog = JSON.parse(readFileSync(join(SNAP, 'catalog.json'), 'utf8')) as {
    practices: { id: string; content_hash: string }[];
  };
  const hashes = JSON.parse(readFileSync(join(SNAP, 'hashes.json'), 'utf8')) as Record<string, string>;
  const byId = new Map(catalog.practices.map((p) => [p.id, p]));

  for (const file of readdirSync(join(SNAP, 'md'))) {
    const id = file.split('@')[0];
    test(`${id} reproduces its frozen hash`, () => {
      const raw = readFileSync(join(SNAP, 'md', file), 'utf8');
      expect(contentHash(practiceFromMarkdown(raw))).toBe(hashes[id]);
      expect(hashes[id]).toBe(byId.get(id)!.content_hash);
    });
  }
});
