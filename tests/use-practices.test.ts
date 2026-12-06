// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const PLUGIN = join(ROOT, 'plugins/use-practices');
const BUNDLE = join(PLUGIN, 'skills/use-practices/scripts/agentpractices.js');
const plugin = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin/plugin.json'), 'utf8'));
const skill = readFileSync(join(PLUGIN, 'skills/use-practices/SKILL.md'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'packages/cli/package.json'), 'utf8'));
const market = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/marketplace.json'), 'utf8'));

describe('use-practices packaging', () => {
  test('the marketplace has the plugin', () => {
    const entry = market.plugins.find((p: { name: string }) => p.name === 'use-practices');
    expect(entry).toBeDefined();
    expect(entry.source).toBe('./plugins/use-practices');
  });

  test('plugin, skill and CLI versions agree', () => {
    const fm = /^---\n([\s\S]*?)\n---/.exec(skill);
    expect(fm).not.toBeNull();
    const version = /^\s+version:\s*(\S+)$/m.exec(fm![1])![1];
    expect(plugin.version).toBe('1.0.0');
    expect(pkg.version).toBe('1.0.0');
    expect(version).toBe('1.0.0');
    expect(/^name:\s*use-practices$/m.test(fm![1])).toBe(true);
  });

  test('the skill description is usable and declares Bun', () => {
    const desc = /^description:\s*(.+)$/m.exec(skill)![1];
    expect(desc).toContain('USE WHEN');
    expect(desc.length).toBeLessThanOrEqual(1024);
    expect(/^compatibility:.*\bBun\b/m.test(skill)).toBe(true);
  });

  test('every bun command uses the bundled CLI', () => {
    const commands = skill.split('\n').filter((line) => /^\s*bun\s/.test(line));
    expect(commands.length).toBeGreaterThan(0);
    for (const line of commands) expect(line).toContain('<skill base directory>/scripts/agentpractices.js');
  });

  test('the skill carries the role limits, citation and conformance table', () => {
    expect(skill).toContain('BP-NNNN rN');
    expect(skill).toContain('Only Ratchet runs `update`');
    expect(skill).toContain('| Rule | Result | Evidence |');
    expect(skill).toContain('branch');
    expect(skill).toContain('pull request');
    expect(skill).toMatch(/never edit/i);
    for (const result of ['met', 'waived', 'not applicable']) expect(skill).toContain(result);
  });

  test('the bundle exists, reports the version and matches the source', () => {
    expect(existsSync(BUNDLE)).toBe(true);
    const run = Bun.spawnSync(['bun', BUNDLE, '--version'], { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString().trim()).toBe('1.0.0');
    const check = Bun.spawnSync(['bun', 'scripts/build-cli.ts', '--check'], {
      cwd: ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(check.exitCode).toBe(0);
  });

  test('the bundle has the default catalogue host and no telemetry', () => {
    const bundle = readFileSync(BUNDLE, 'utf8');
    expect(bundle).toContain('https://agentpractices.dev/catalog.json');
    expect(/analytics|telemetry|sentry|posthog|mixpanel/i.test(bundle)).toBe(false);
  });

  test('the eval runner is part of bun run evals', () => {
    const rootPkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    expect(rootPkg.scripts.evals).toContain('plugins/use-practices/skills/use-practices/evals/run.ts');
  });
});
