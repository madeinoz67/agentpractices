// author: Stephen Eaton
import type { CatalogEntry, LoadedCatalog } from './catalog';
import { ConfigError } from './errors';
import type { Binding, Manifest, Mode } from './manifest';

export interface ResolvedPractice {
  entry: CatalogEntry;
  selectedBy: string[];
  mode: Mode;
  tighten: number[];
  enforce: Binding[];
}

export interface Resolution {
  practices: ResolvedPractice[];
  excluded: { id: string; reason: string }[];
  warnings: string[];
  superseded: { from: string; to: string }[];
}

/** A trailing `.*` matches the code and its descendants; a bare code matches exactly. */
export const domainMatches = (domain: string, filter: string): boolean => {
  if (filter.endsWith('.*')) {
    const base = filter.slice(0, -2);
    return domain === base || domain.startsWith(base + '.');
  }
  return domain === filter;
};

export const roleMatches = (roles: string[], filter: string): boolean =>
  roles.includes(filter) || roles.includes('any');

export const stageMatches = (stages: string[], filters: string[]): boolean =>
  filters.length === 0 || stages.some((s) => filters.includes(s));

const rank = (reason: string): number =>
  reason === 'explicit' ? 0 : reason.startsWith('superseded:') ? 1 : reason.startsWith('domain:') ? 2 : 3;

const ordered = (reasons: Iterable<string>): string[] =>
  [...new Set(reasons)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

interface Followed {
  final: CatalogEntry;
  chain: { from: string; to: string }[];
}

export function follow(
  start: CatalogEntry,
  cat: LoadedCatalog,
  explicit: boolean,
  channel: Manifest['channel'],
  warnings: string[],
): Followed | null {
  const chain: { from: string; to: string }[] = [];
  let current = start;
  const seen = new Set([current.id]);
  while (current.status === 'deprecated') {
    const nextId = current.superseded_by;
    if (!nextId) {
      if (explicit) throw new ConfigError(`${current.id} is deprecated with no successor`);
      warnings.push(`${current.id} is deprecated with no successor; dropped`);
      return null;
    }
    const next = cat.byId.get(nextId);
    if (!next) throw new ConfigError(`${current.id} is deprecated but its successor ${nextId} is not in the catalogue`);
    if (seen.has(next.id)) throw new ConfigError(`supersession cycle: ${[...seen, next.id].join(' -> ')}`);
    seen.add(next.id);
    chain.push({ from: current.id, to: next.id });
    current = next;
  }
  if (current.status === 'draft' && channel !== 'include-draft') {
    warnings.push(`${start.id} supersedes to ${current.id}, which is draft; kept because ${start.id} is deprecated`);
  }
  if (current.status !== 'adopted' && current.status !== 'draft') {
    throw new ConfigError(`${current.id}: unknown catalogue status ${current.status}`);
  }
  return { final: current, chain };
}

/**
 * Resolve the manifest against one catalogue snapshot.
 * Filter vocabulary and every referenced ID are checked here, before any fetch or write.
 */
export function resolveSelection(m: Manifest, cat: LoadedCatalog): Resolution {
  const warnings = [...cat.warnings];
  const superseded: { from: string; to: string }[] = [];
  const supersededSeen = new Set<string>();
  const recordChain = (chain: { from: string; to: string }[]) => {
    for (const hop of chain) {
      const key = `${hop.from}->${hop.to}`;
      if (supersededSeen.has(key)) continue;
      supersededSeen.add(key);
      superseded.push(hop);
    }
  };
  const excludedMap = new Map<string, string>();
  const selected = new Map<string, { entry: CatalogEntry; reasons: Set<string> }>();

  const domainKnown = (base: string) =>
    cat.vocabulary.domains.includes(base) || cat.vocabulary.domains.some((d) => d.startsWith(base + '.'));
  for (const filter of m.select.domains) {
    const base = filter.endsWith('.*') ? filter.slice(0, -2) : filter;
    if (!domainKnown(base)) throw new ConfigError(`select.domains: unknown domain ${base}`);
  }
  for (const role of m.select.roles) {
    if (!cat.vocabulary.roles.includes(role)) throw new ConfigError(`select.roles: unknown role ${role}`);
  }
  for (const stage of m.select.stage) {
    if (!cat.vocabulary.stages.includes(stage)) throw new ConfigError(`select.stage: unknown stage ${stage}`);
  }
  for (const id of m.select.include) {
    if (!cat.byId.has(id)) throw new ConfigError(`select.include: ${id} is not in the catalogue`);
    if (m.practice[id]?.mode === 'off') throw new ConfigError(`select.include names ${id}, but its practice table is mode = "off"`);
  }
  // #406: select.blueprints may name only real blueprints; the catalogue is where the type is known.
  for (const id of m.select.blueprints) {
    const entry = cat.byId.get(id);
    if (!entry) throw new ConfigError(`select.blueprints: ${id} is not in the catalogue`);
    if (entry.type !== 'blueprint') throw new ConfigError(`select.blueprints: ${id} is not a blueprint`);
  }
  for (const id of m.select.exclude) {
    if (!cat.byId.has(id)) throw new ConfigError(`select.exclude: ${id} is not in the catalogue`);
  }
  for (const [id, cfg] of Object.entries(m.practice)) {
    if (!cat.byId.has(id)) throw new ConfigError(`practice."${id}": ${id} is not in the catalogue`);
    if (cfg.mode === 'off') excludedMap.set(id, cfg.reason ?? '');
  }
  for (const id of m.select.exclude) {
    const cfg = m.practice[id];
    if (!cfg || cfg.mode !== 'off' || !cfg.reason?.trim()) {
      throw new ConfigError(`select.exclude: ${id} needs [practice."${id}"] with mode = "off" and a reason`);
    }
    excludedMap.set(id, cfg.reason);
  }
  for (const role of Object.keys(m.roles)) {
    if (!cat.vocabulary.roles.includes(role)) throw new ConfigError(`roles: unknown catalogue role ${role}`);
  }

  const add = (entry: CatalogEntry, reasons: Iterable<string>) => {
    const current = selected.get(entry.id);
    if (current) {
      for (const reason of reasons) current.reasons.add(reason);
      return;
    }
    selected.set(entry.id, { entry, reasons: new Set(reasons) });
  };

  const reasonsFor = (entry: CatalogEntry, explicit: boolean): string[] => {
    const reasons: string[] = [];
    if (explicit) reasons.push('explicit');
    if (m.select.domains.length) {
      for (const filter of m.select.domains) if (domainMatches(entry.domain, filter)) reasons.push(`domain:${filter}`);
    } else {
      reasons.push('all');
    }
    return reasons;
  };

  const matches = (entry: CatalogEntry): boolean => {
    const domainOk = m.select.domains.length === 0 || m.select.domains.some((f) => domainMatches(entry.domain, f));
    const roleOk = m.select.roles.length === 0 || m.select.roles.some((r) => roleMatches(entry.roles, r));
    const stageOk = m.select.stage.length === 0 || stageMatches(entry.stage, m.select.stage);
    return domainOk && roleOk && stageOk;
  };

  for (const entry of cat.catalog.practices) {
    if (excludedMap.has(entry.id)) continue;
    // A blueprint in select.blueprints is an explicit ask, as include is: it selects a draft
    // blueprint without switching the channel (#406 decision 8).
    const explicit = m.select.include.includes(entry.id) || m.select.blueprints.includes(entry.id);
    if (!explicit && !matches(entry)) continue;

    if (entry.status === 'deprecated') {
      const followed = follow(entry, cat, explicit, m.channel, warnings);
      if (!followed) continue;
      recordChain(followed.chain);
      if (excludedMap.has(followed.final.id)) {
        warnings.push(`${entry.id} supersedes to ${followed.final.id}, which is excluded; dropped`);
        continue;
      }
      add(followed.final, [...reasonsFor(entry, explicit), `superseded:${entry.id}`]);
      continue;
    }

    if (entry.status === 'draft' && !explicit && m.channel !== 'include-draft') continue;
    if (entry.status !== 'adopted' && entry.status !== 'draft') {
      throw new ConfigError(`${entry.id}: unknown catalogue status ${entry.status}`);
    }
    add(entry, reasonsFor(entry, explicit));
  }

  for (const [id, cfg] of Object.entries(m.practice)) {
    if (cfg.mode === 'off') continue;
    if (!selected.has(id)) warnings.push(`practice."${id}": configuration is present but the practice is not selected`);
  }

  const practices: ResolvedPractice[] = [...selected.values()]
    .map(({ entry, reasons }) => {
      const cfg = m.practice[entry.id];
      return {
        entry,
        selectedBy: ordered(reasons),
        mode: (cfg?.mode === 'off' ? 'enforce' : cfg?.mode) ?? 'enforce',
        tighten: cfg?.tighten ?? [],
        enforce: cfg?.enforce ?? [],
      };
    })
    .sort((a, b) => a.entry.id.localeCompare(b.entry.id));

  const excluded = [...excludedMap.entries()]
    .map(([id, reason]) => ({ id, reason }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { practices, excluded, warnings, superseded };
}
