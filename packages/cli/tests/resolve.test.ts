// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import type { CatalogEntry, LoadedCatalog } from '../src/lib/catalog';
import { ConfigError } from '../src/lib/errors';
import type { Manifest } from '../src/lib/manifest';
import { domainMatches, resolveSelection, roleMatches, stageMatches } from '../src/lib/resolve';

const entry = (over: Partial<CatalogEntry> = {}): CatalogEntry => ({
  id: 'BP-0001',
  title: 'Title',
  description: 'Description',
  domain: 'D.SWE.CLI',
  type: 'guideline',
  roles: ['implementer'],
  stage: ['build'],
  status: 'adopted',
  version: '1.0.0',
  updated: '2026-12-01',
  reviewed: '2026-12-01',
  review_by: '2027-12-01',
  related: [],
  superseded_by: null,
  sources: [],
  slug: 'x',
  content_hash: 'sha256:' + '0'.repeat(64),
  domain_path: [],
  url: 'u',
  md_url: 'm',
  report_url: 'r',
  ...over,
});

const loaded = (entries: CatalogEntry[]): LoadedCatalog => {
  const domains = new Set<string>();
  const roles = new Set<string>(['any']);
  const stages = new Set<string>();
  for (const e of entries) {
    domains.add(e.domain);
    for (const r of e.roles) roles.add(r);
    for (const s of e.stage) stages.add(s);
  }
  return {
    catalog: { version: 1, taxonomy_version: '0.0.0', generated: '', count: entries.length, practices: entries },
    taxonomy: null,
    vocabulary: { domains: [...domains].sort(), roles: [...roles].sort(), stages: [...stages].sort() },
    byId: new Map(entries.map((e) => [e.id, e])),
    catalogUrl: 'https://example.test/catalog.json',
    warnings: [],
  };
};

const manifest = (over: Partial<Manifest> = {}): Manifest => ({
  schema: 1,
  catalog: 'https://example.test/catalog.json',
  channel: 'include-draft',
  select: { domains: [], roles: [], stage: [], include: [], exclude: [], blueprints: [] },
  update: { patch: 'auto', minor: 'pr', major: 'manual' },
  roles: {},
  practice: {},
  blueprint: {},
  waiver: [],
  ...over,
});

const ids = (r: ReturnType<typeof resolveSelection>) => r.practices.map((p) => p.entry.id);

describe('filter primitives', () => {
  test('domain filters', () => {
    expect(domainMatches('D.SWE.CLI', 'D.SWE.*')).toBe(true);
    expect(domainMatches('D.SWE', 'D.SWE.*')).toBe(true);
    expect(domainMatches('D.SWEX', 'D.SWE.*')).toBe(false);
    expect(domainMatches('D.SWE.CLI', 'D.SWE.CLI')).toBe(true);
    expect(domainMatches('D.SWE.CLI', 'D.SWE')).toBe(false);
  });
  test('role filters, with any', () => {
    expect(roleMatches(['reviewer'], 'reviewer')).toBe(true);
    expect(roleMatches(['any'], 'reviewer')).toBe(true);
    expect(roleMatches(['planner'], 'reviewer')).toBe(false);
  });
  test('stage filters are OR within the list', () => {
    expect(stageMatches(['build'], [])).toBe(true);
    expect(stageMatches(['build'], ['verify', 'build'])).toBe(true);
    expect(stageMatches(['build'], ['verify'])).toBe(false);
  });
});

describe('selection', () => {
  test('no filters selects every status-eligible practice as "all"', () => {
    const cat = loaded([entry({ id: 'BP-0001' }), entry({ id: 'BP-0002', status: 'draft' })]);
    const r = resolveSelection(manifest(), cat);
    expect(ids(r)).toEqual(['BP-0001', 'BP-0002']);
    expect(r.practices.every((p) => p.selectedBy.join(',') === 'all')).toBe(true);
  });

  test('adopted channel drops drafts; include-draft keeps them', () => {
    const cat = loaded([entry({ id: 'BP-0001' }), entry({ id: 'BP-0002', status: 'draft' })]);
    expect(ids(resolveSelection(manifest({ channel: 'adopted' }), cat))).toEqual(['BP-0001']);
    expect(ids(resolveSelection(manifest({ channel: 'include-draft' }), cat))).toEqual(['BP-0001', 'BP-0002']);
  });

  test('include selects a draft under the adopted channel', () => {
    const cat = loaded([entry({ id: 'BP-0001' }), entry({ id: 'BP-0002', status: 'draft' })]);
    const r = resolveSelection(manifest({ channel: 'adopted', select: { ...manifest().select, include: ['BP-0002'] } }), cat);
    expect(ids(r)).toEqual(['BP-0001', 'BP-0002']);
    expect(new Set(r.practices[1].selectedBy)).toEqual(new Set(['explicit', 'all']));
  });

  test('exclude and mode off remove a practice', () => {
    const cat = loaded([entry({ id: 'BP-0001' }), entry({ id: 'BP-0002' })]);
    const excluded = resolveSelection(
      manifest({ select: { ...manifest().select, exclude: ['BP-0002'] }, practice: { 'BP-0002': { mode: 'off', reason: 'x', tighten: [], enforce: [] } } }),
      cat,
    );
    expect(ids(excluded)).toEqual(['BP-0001']);
    expect(excluded.excluded).toEqual([{ id: 'BP-0002', reason: 'x' }]);

    const off = resolveSelection(
      manifest({ practice: { 'BP-0002': { mode: 'off', reason: 'off', tighten: [], enforce: [] } } }),
      cat,
    );
    expect(ids(off)).toEqual(['BP-0001']);
    expect(off.excluded).toEqual([{ id: 'BP-0002', reason: 'off' }]);
  });

  test('domain, role and stage filters combine, and selected_by names the domain filter', () => {
    const cat = loaded([
      entry({ id: 'BP-0001', domain: 'D.SWE.CLI' }),
      entry({ id: 'BP-0002', domain: 'D.SEC.INJ' }),
    ]);
    const r = resolveSelection(
      manifest({ select: { ...manifest().select, domains: ['D.SWE.*'], roles: ['implementer'], stage: ['build'] } }),
      cat,
    );
    expect(ids(r)).toEqual(['BP-0001']);
    expect(r.practices[0].selectedBy).toEqual(['domain:D.SWE.*']);
  });

  test('selected_by order is explicit, superseded, domain, all', () => {
    const cat = loaded([entry({ id: 'BP-0001', domain: 'D.SWE.CLI' })]);
    const r = resolveSelection(
      manifest({ select: { ...manifest().select, domains: ['D.SWE.*'], include: ['BP-0001'] } }),
      cat,
    );
    expect(r.practices[0].selectedBy).toEqual(['explicit', 'domain:D.SWE.*']);
  });

  test('unknown filters and ids are config errors', () => {
    const cat = loaded([entry({ id: 'BP-0001' })]);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, domains: ['D.NOPE.*'] } }), cat)).toThrow(ConfigError);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, roles: ['wizard'] } }), cat)).toThrow(ConfigError);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, stage: ['ship' as never] } }), cat)).toThrow(ConfigError);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, include: ['BP-9999'] } }), cat)).toThrow(ConfigError);
    expect(() => resolveSelection(manifest({ practice: { 'BP-9999': { mode: 'advise', tighten: [], enforce: [] } } }), cat)).toThrow(ConfigError);
    expect(() => resolveSelection(manifest({ roles: { wizard: ['x'] } }), cat)).toThrow(ConfigError);
  });

  test('a practice table for an unselected practice warns', () => {
    const cat = loaded([entry({ id: 'BP-0001', domain: 'D.SWE.CLI' }), entry({ id: 'BP-0002', domain: 'D.SEC.INJ' })]);
    const r = resolveSelection(
      manifest({
        select: { ...manifest().select, domains: ['D.SWE.CLI'], include: ['BP-0001'] },
        practice: { 'BP-0002': { mode: 'advise', tighten: [], enforce: [] } },
      }),
      cat,
    );
    expect(r.warnings.some((w) => w.includes('BP-0002'))).toBe(true);
  });
});

describe('supersession', () => {
  const chain = () =>
    loaded([
      entry({ id: 'BP-0001', status: 'deprecated', superseded_by: 'BP-0002' }),
      entry({ id: 'BP-0002', status: 'deprecated', superseded_by: 'BP-0003' }),
      entry({ id: 'BP-0003', status: 'adopted' }),
    ]);

  test('follows a two-hop chain and records each source', () => {
    const r = resolveSelection(manifest({ channel: 'adopted', select: { ...manifest().select, include: ['BP-0001'] } }), chain());
    expect(ids(r)).toEqual(['BP-0003']);
    expect(r.superseded).toEqual([
      { from: 'BP-0001', to: 'BP-0002' },
      { from: 'BP-0002', to: 'BP-0003' },
    ]);
    expect(r.practices[0].selectedBy).toContain('superseded:BP-0001');
  });

  test('a successor that is draft is kept under the adopted channel, with a warning', () => {
    const cat = loaded([
      entry({ id: 'BP-0001', status: 'deprecated', superseded_by: 'BP-0002' }),
      entry({ id: 'BP-0002', status: 'draft' }),
    ]);
    const r = resolveSelection(manifest({ channel: 'adopted', select: { ...manifest().select, include: ['BP-0001'] } }), cat);
    expect(ids(r)).toEqual(['BP-0002']);
    expect(r.warnings.some((w) => w.includes('draft'))).toBe(true);
  });

  test('an explicit deprecated practice without a successor is a config error', () => {
    const cat = loaded([entry({ id: 'BP-0001', status: 'deprecated' })]);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, include: ['BP-0001'] } }), cat)).toThrow(ConfigError);
  });

  test('a filter-selected deprecated practice without a successor is dropped with a warning', () => {
    const cat = loaded([entry({ id: 'BP-0001', status: 'deprecated' })]);
    const r = resolveSelection(manifest(), cat);
    expect(ids(r)).toEqual([]);
    expect(r.warnings.some((w) => w.includes('deprecated'))).toBe(true);
  });

  test('a supersession cycle is a config error', () => {
    const cat = loaded([
      entry({ id: 'BP-0001', status: 'deprecated', superseded_by: 'BP-0002' }),
      entry({ id: 'BP-0002', status: 'deprecated', superseded_by: 'BP-0001' }),
    ]);
    expect(() => resolveSelection(manifest({ select: { ...manifest().select, include: ['BP-0001'] } }), cat)).toThrow(ConfigError);
  });
});

describe('effective config', () => {
  test('copies mode, tighten and enforce, with defaults', () => {
    const cat = loaded([entry({ id: 'BP-0001' }), entry({ id: 'BP-0002' })]);
    const r = resolveSelection(
      manifest({ practice: { 'BP-0001': { mode: 'advise', tighten: [2], enforce: [{ rule: 2, check: 'reviewer' }] } } }),
      cat,
    );
    const a = r.practices.find((p) => p.entry.id === 'BP-0001')!;
    const b = r.practices.find((p) => p.entry.id === 'BP-0002')!;
    expect(a.mode).toBe('advise');
    expect(a.tighten).toEqual([2]);
    expect(a.enforce).toEqual([{ rule: 2, check: 'reviewer' }]);
    expect(b.mode).toBe('enforce');
    expect(b.tighten).toEqual([]);
    expect(b.enforce).toEqual([]);
  });
});
