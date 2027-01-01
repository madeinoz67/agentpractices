// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  loadCatalog,
  parseCatalog,
  parseTaxonomy,
  verifyPractice,
  type Catalog,
  type CatalogEntry,
  type Transport,
} from '../src/lib/catalog';
import { ConfigError, IntegrityError, NetworkError } from '../src/lib/errors';
import { contentHash } from '../src/lib/hash';
import { practiceFromMarkdown } from '../src/lib/frontmatter';
import { createTransport, resolvePracticeUrl } from '../src/lib/transport';

const SNAP = join(import.meta.dir, 'fixtures/snapshot');
const CATALOG_URL = pathToFileURL(join(SNAP, 'catalog.json')).href;
const snapshot = JSON.parse(readFileSync(join(SNAP, 'catalog.json'), 'utf8')) as Catalog;
const entry = snapshot.practices[0];
const rawOf = (e: CatalogEntry) => readFileSync(join(SNAP, e.md_url), 'utf8');

const mapTransport = (map: Record<string, string>): Transport => ({
  async get(url) {
    if (!(url in map)) throw new NetworkError(`not found ${url}`);
    return map[url];
  },
});

describe('resolvePracticeUrl', () => {
  test('keeps a same-origin absolute md_url', () => {
    expect(resolvePracticeUrl('https://agentpractices.dev/a/b.md', 'https://agentpractices.dev/catalog.json'))
      .toBe('https://agentpractices.dev/a/b.md');
  });

  test('re-bases a hostile absolute md_url onto the catalogue origin', () => {
    expect(resolvePracticeUrl('https://evil.test/a.md', 'https://agentpractices.dev/catalog.json'))
      .toBe('https://agentpractices.dev/a.md');
    expect(resolvePracticeUrl('//evil.test/a.md', 'https://agentpractices.dev/catalog.json'))
      .toBe('https://agentpractices.dev/a.md');
  });

  test('resolves a relative md_url against the catalogue URL', () => {
    expect(resolvePracticeUrl('md/BP-0001.md', 'file:///tmp/snap/catalog.json')).toBe('file:///tmp/snap/md/BP-0001.md');
  });

  test('rejects an unsupported scheme', () => {
    expect(() => resolvePracticeUrl('ftp://example.test/a.md', 'https://agentpractices.dev/catalog.json')).toThrow(ConfigError);
  });

  test('rejects a credentialed md_url without echoing the secret', () => {
    let message = '';
    try {
      resolvePracticeUrl('https://user:secret@agentpractices.dev/a.md', 'https://agentpractices.dev/catalog.json');
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      message = (e as Error).message;
    }
    expect(message).toContain('credentials');
    expect(message).not.toContain('secret');
  });
});

describe('transport security', () => {
  const base = 'https://agentpractices.dev/catalog.json';
  const fetchOf = (impl: (url: string) => Promise<Response>) => impl as unknown as typeof fetch;

  test('refuses another origin', async () => {
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => new Response('x')) });
    await expect(t.get('https://evil.test/a.md')).rejects.toThrow(/outside/);
  });

  test('refuses credentials in a URL without echoing them', async () => {
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => new Response('x')) });
    const err = (await t.get('https://user:pass@agentpractices.dev/a.md').catch((e) => e)) as Error;
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.message).toContain('credentials');
    expect(err.message).not.toContain('pass');
  });

  test('refuses an off-origin redirect', async () => {
    const t = createTransport(base, {
      quiet: true,
      fetchImpl: fetchOf(async () => new Response(null, { status: 302, headers: { location: 'https://evil.test/x' } })),
    });
    await expect(t.get(base)).rejects.toThrow(/outside/);
  });

  test('reports a 404', async () => {
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => new Response('nope', { status: 404 })) });
    await expect(t.get(base)).rejects.toThrow(/404/);
  });

  test('enforces the response size cap', async () => {
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => new Response('xxxxxxxxxx')) });
    await expect(t.get(base, { maxBytes: 5 })).rejects.toThrow(/larger than/);
  });

  test('times out', async () => {
    const t = createTransport(base, {
      quiet: true,
      timeoutMs: 10,
      fetchImpl: fetchOf(() => new Promise<Response>(() => {})),
    });
    await expect(t.get(base)).rejects.toThrow(/timed out/);
  });

  test('a body read failure is a network error', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new Error('stream broke'));
      },
    });
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => new Response(body)) });
    const err = (await t.get(base).catch((e) => e)) as Error;
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.message).toContain('cannot read');
  });

  test('the default cap is 5 MB and the catalogue cap is 20 MB', async () => {
    const big = new Response('x', { headers: { 'content-length': String(6 * 1024 * 1024) } });
    const t = createTransport(base, { quiet: true, fetchImpl: fetchOf(async () => big) });
    await expect(t.get(base)).rejects.toThrow(/larger than/);

    const seen: number[] = [];
    const fake: Transport = {
      async get(_url, opts) {
        seen.push(opts?.maxBytes ?? 0);
        throw new NetworkError('stop');
      },
    };
    await expect(loadCatalog(base, fake)).rejects.toThrow(NetworkError);
    expect(seen[0]).toBe(20 * 1024 * 1024);
  });
});

describe('catalogue parsing', () => {
  test('loads the recorded snapshot with its taxonomy', async () => {
    const loaded = await loadCatalog(CATALOG_URL, createTransport(CATALOG_URL, { quiet: true }));
    expect(loaded.catalog.count).toBe(snapshot.count);
    expect(loaded.byId.size).toBe(snapshot.count);
    expect(loaded.taxonomy).not.toBeNull();
    expect(loaded.vocabulary.domains).toContain('D.SWE.CLI');
    expect(loaded.vocabulary.roles).toContain('any');
    expect(loaded.vocabulary.stages).toContain('build');
    expect(loaded.warnings).toEqual([]);
  });

  test('a catalogue without taxonomy.json loads with a warning and a derived vocabulary', async () => {
    const catalog = JSON.stringify({ ...snapshot, practices: [entry], count: 1 });
    const loaded = await loadCatalog('https://example.test/catalog.json', mapTransport({
      'https://example.test/catalog.json': catalog,
    }));
    expect(loaded.taxonomy).toBeNull();
    expect(loaded.warnings).toHaveLength(1);
    expect(loaded.vocabulary.roles).toContain('any');
    expect(loaded.vocabulary.stages).toContain('build');
    expect(loaded.vocabulary.domains).toContain(entry.domain);
  });

  test('rejects a count mismatch, duplicate ids, bad ids, versions and hashes', () => {
    const one = (over: Partial<Catalog> = {}) => JSON.stringify({ ...snapshot, practices: [entry], count: 1, ...over });
    expect(() => parseCatalog(one({ count: 2 }))).toThrow(IntegrityError);
    expect(() => parseCatalog(one({ practices: [entry, entry], count: 2 }))).toThrow(IntegrityError);
    expect(() => parseCatalog(one({ practices: [{ ...entry, id: 'BP-12' }] }))).toThrow(IntegrityError);
    expect(() => parseCatalog(one({ practices: [{ ...entry, version: '1.0' }] }))).toThrow(IntegrityError);
    expect(() => parseCatalog(one({ practices: [{ ...entry, content_hash: 'abc' }] }))).toThrow(IntegrityError);
  });

  test('a non-JSON body is a network failure', async () => {
    await expect(loadCatalog('https://example.test/catalog.json', mapTransport({
      'https://example.test/catalog.json': 'not json',
    }))).rejects.toThrow(NetworkError);
  });

  test('parses the recorded taxonomy', () => {
    const t = parseTaxonomy(readFileSync(join(SNAP, 'taxonomy.json'), 'utf8'));
    expect(t.version).toBe('0.11.0');
    expect(t.facets.role.map((r) => r.id)).toContain('any');
  });
});

describe('verifyPractice', () => {
  test('returns both hashes for a matching page', () => {
    const raw = rawOf(entry);
    const v = verifyPractice(raw, entry);
    expect(v.practice.id).toBe(entry.id);
    expect(v.contentHash).toBe(entry.content_hash);
    expect(v.fileSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(v.rules.length).toBeGreaterThan(0);
  });

  test('rejects the wrong id, the wrong version and changed bytes', () => {
    const raw = rawOf(entry);
    expect(() => verifyPractice(raw, { ...entry, id: 'BP-9999' })).toThrow(IntegrityError);
    expect(() => verifyPractice(raw, { ...entry, version: '9.9.9' })).toThrow(IntegrityError);
    expect(() => verifyPractice(raw + '\nchanged\n', entry)).toThrow(IntegrityError);
  });

  test('rejects a path-traversal version before any path is built', () => {
    const raw = rawOf(entry);
    expect(() => verifyPractice(raw, { ...entry, version: '../../etc/passwd' })).toThrow(IntegrityError);
  });
});

describe('blueprint composes (#399)', () => {
  const BLUEPRINT_MD =
    '---\nid: BP-0012\nversion: 1.0.0\ntitle: T\ndescription: D.\ndomain: D.SWE.CLI\ntype: blueprint\n' +
    'roles: [implementer]\nstage: [build]\nstatus: draft\nrelated: []\nsuperseded_by: null\nsources: []\n' +
    'composes:\n  - slot: check\n    members:\n      - { id: BP-0002, phase: 1, need: required, why: "the controller decides done" }\n' +
    '---\n\n## Rules\n\n1. **MUST** hold the seams between the members.\n';
  const composes = [{ slot: 'check', members: [{ id: 'BP-0002', phase: 1, need: 'required', why: 'the controller decides done' }] }];

  test('parseCatalog round-trips composes on a blueprint entry', () => {
    const cat = parseCatalog(JSON.stringify({ ...snapshot, practices: [{ ...entry, type: 'blueprint', composes }], count: 1 }));
    expect(cat.practices[0].composes).toEqual(composes);
  });

  test('an entry without composes keeps no composes key', () => {
    const cat = parseCatalog(JSON.stringify({ ...snapshot, practices: [entry], count: 1 }));
    expect(cat.practices[0]).not.toHaveProperty('composes');
  });

  test('a malformed composes member is an integrity error', () => {
    const bad = [{ slot: 'check', members: [{ id: 'BP-0002', phase: 'one', need: 'required', why: 'w' }] }];
    expect(() => parseCatalog(JSON.stringify({ ...snapshot, practices: [{ ...entry, type: 'blueprint', composes: bad }], count: 1 }))).toThrow(IntegrityError);
    const emptyMembers = [{ slot: 'check', members: [] }];
    expect(() => parseCatalog(JSON.stringify({ ...snapshot, practices: [{ ...entry, type: 'blueprint', composes: emptyMembers }], count: 1 }))).toThrow(IntegrityError);
  });

  test('verifyPractice accepts a blueprint page whose hash covers composes', () => {
    const e: CatalogEntry = { ...entry, id: 'BP-0012', version: '1.0.0', type: 'blueprint', composes, content_hash: contentHash(practiceFromMarkdown(BLUEPRINT_MD)) };
    expect(() => verifyPractice(BLUEPRINT_MD, e)).not.toThrow();
  });

  test('verifyPractice rejects a hash computed without composes (why a 1.0.x CLI fails closed on a blueprint)', () => {
    const { composes: _dropped, ...without } = practiceFromMarkdown(BLUEPRINT_MD);
    const e: CatalogEntry = { ...entry, id: 'BP-0012', version: '1.0.0', type: 'blueprint', content_hash: contentHash(without) };
    expect(() => verifyPractice(BLUEPRINT_MD, e)).toThrow(/content hash/);
  });
});
