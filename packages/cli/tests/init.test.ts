// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { inspectRepo } from '../src/lib/commands/init';
import { parseManifest } from '../src/lib/manifest';
import { makeRepo, writeTaxonomy } from './helpers';

const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');
const SOURCE_DOMAINS = ['D.AGT', 'D.SWE', 'D.OPS', 'D.SEC', 'D.DOC', 'D.KNO', 'D.MAS'];

const run = (...args: string[]) => {
  const p = Bun.spawnSync(['bun', CLI, ...args], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};

const initRoot = (files: string[] = []): string => {
  const root = mkdtempSync(join(tmpdir(), 'ap-init-'));
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), '');
  }
  return root;
};

const sourceRepo = () => {
  const source = makeRepo([
    { id: 'BP-0001', version: '1.0.0', domain: 'D.SWE.CLI' },
    { id: 'BP-0002', version: '1.0.0', domain: 'D.AGT.SKL' },
  ]);
  writeTaxonomy(source.root, SOURCE_DOMAINS);
  return source;
};

describe('inspectRepo', () => {
  test('detects language, agent, CI, security, docs, knowledge and multi-agent markers', () => {
    const root = initRoot([
      'package.json',
      'AGENTS.md',
      '.github/workflows/ci.yml',
      'SECURITY.md',
      'docs/index.md',
      'taxonomy/domains.yaml',
      '.claude/agents/a.md',
    ]);
    try {
      const p = inspectRepo(root);
      for (const d of ['D.SWE.*', 'D.AGT.*', 'D.OPS.*', 'D.SEC.*', 'D.DOC.*', 'D.KNO.*', 'D.MAS.*']) {
        expect(p.domains).toContain(d);
      }
      expect(p.stage).toContain('operate');
      expect(p.domains).toEqual([...p.domains].sort());
      expect(new Set(p.domains).size).toBe(p.domains.length);
      expect(p.roles).toEqual(['orchestrator', 'planner', 'implementer', 'reviewer']);
      expect(p.channel).toBe('include-draft');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('an empty repo still gets D.AGT.*', () => {
    const root = initRoot();
    try {
      expect(inspectRepo(root).domains).toEqual(['D.AGT.*']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('init', () => {
  test('writes the manifest, lock and vendored files', () => {
    const source = sourceRepo();
    const root = initRoot(['package.json', 'AGENTS.md', '.github/workflows/ci.yml', 'SECURITY.md']);
    try {
      const r = run('init', '--root', root, '--catalog', source.catalogUrl, '--json');
      expect(r.code).toBe(0);
      const j = JSON.parse(r.out);
      expect(j.command).toBe('init');
      expect(j.manifest).toBe('agentpractices.toml');
      expect(j.dryRun).toBe(false);
      expect(j.gitattributes).toBe(true);
      expect(j.practices.map((p: { id: string }) => p.id).sort()).toEqual(['BP-0001', 'BP-0002']);
      const attributes = readFileSync(join(root, '.gitattributes'), 'utf8');
      expect(attributes).toContain('agentpractices.toml text eol=lf');
      expect(attributes).toContain('agentpractices.lock.json text eol=lf');
      expect(attributes).toContain('.agentpractices/** text eol=lf');

      const manifest = parseManifest(readFileSync(join(root, 'agentpractices.toml'), 'utf8'));
      expect(manifest.channel).toBe('include-draft');
      expect(manifest.select.domains).toContain('D.SWE.*');
      expect(manifest.select.domains).toContain('D.AGT.*');
      expect(existsSync(join(root, 'agentpractices.lock.json'))).toBe(true);
      expect(existsSync(join(root, '.agentpractices', 'BP-0001@1.0.0.md'))).toBe(true);
      expect(existsSync(join(root, '.agentpractices', 'BP-0002@1.0.0.md'))).toBe(true);
    } finally {
      source.cleanup();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('preserves an existing .gitattributes and appends the line-ending block', () => {
    const source = sourceRepo();
    const root = initRoot(['package.json']);
    try {
      writeFileSync(join(root, '.gitattributes'), '*.png binary\n');
      const r = run('init', '--root', root, '--catalog', source.catalogUrl, '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).gitattributes).toBe(true);
      const attributes = readFileSync(join(root, '.gitattributes'), 'utf8');
      expect(attributes).toContain('*.png binary');
      expect(attributes).toContain('agentpractices.lock.json text eol=lf');
      expect(attributes).toContain('.agentpractices/** text eol=lf');
    } finally {
      source.cleanup();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('refuses to overwrite an existing manifest or lock', () => {
    const source = sourceRepo();
    const root = initRoot();
    try {
      writeFileSync(join(root, 'agentpractices.toml'), 'schema = 1\n');
      const r = run('init', '--root', root, '--catalog', source.catalogUrl);
      expect(r.code).toBe(1);
      expect(existsSync(join(root, 'agentpractices.lock.json'))).toBe(false);
    } finally {
      source.cleanup();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('--dry-run writes nothing', () => {
    const source = sourceRepo();
    const root = initRoot(['package.json']);
    try {
      const r = run('init', '--root', root, '--catalog', source.catalogUrl, '--dry-run', '--json');
      expect(r.code).toBe(0);
      expect(JSON.parse(r.out).dryRun).toBe(true);
      expect(existsSync(join(root, 'agentpractices.toml'))).toBe(false);
      expect(existsSync(join(root, 'agentpractices.lock.json'))).toBe(false);
      expect(existsSync(join(root, '.agentpractices'))).toBe(false);
    } finally {
      source.cleanup();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('--pr exits 2 with a phase-2 message and writes nothing', () => {
    const source = sourceRepo();
    const root = initRoot(['package.json']);
    try {
      const r = run('init', '--root', root, '--catalog', source.catalogUrl, '--pr');
      expect(r.code).toBe(2);
      expect(r.err).toContain('phase 2');
      expect(existsSync(join(root, 'agentpractices.toml'))).toBe(false);
    } finally {
      source.cleanup();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('a fetch failure leaves no manifest, lock or vendored files', () => {
    const root = initRoot(['package.json']);
    try {
      const r = run('init', '--root', root, '--catalog', 'file:///nonexistent/catalog.json');
      expect(r.code).toBe(1);
      expect(existsSync(join(root, 'agentpractices.toml'))).toBe(false);
      expect(existsSync(join(root, 'agentpractices.lock.json'))).toBe(false);
      expect(existsSync(join(root, '.agentpractices'))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
