// author: Stephen Eaton
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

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
  }, 30_000);

  test('the bundle has the default catalogue host and no telemetry', () => {
    const bundle = readFileSync(BUNDLE, 'utf8');
    expect(bundle).toContain('https://agentpractices.dev/catalog.json');
    expect(/analytics|telemetry|sentry|posthog|mixpanel/i.test(bundle)).toBe(false);
  });

  test('the eval runner is part of bun run evals', () => {
    const rootPkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    expect(rootPkg.scripts.evals).toContain('plugins/use-practices/skills/use-practices/evals/run.ts');
  });

  test('the npm package metadata is publishable', () => {
    expect(pkg.name).toBe('agentpractices');
    expect(pkg.version).toBe('1.0.0');
    expect(pkg.bin.agentpractices).toBe('./dist/cli.js');
    expect(pkg.files).toEqual(['dist', 'README.md']);
    expect(pkg.publishConfig.access).toBe('public');
    expect(pkg.engines.bun).toBeTruthy();
  });

  test('npm pack contains the build, README and manifest only', () => {
    const build = Bun.spawnSync(['bun', 'scripts/build-cli.ts', '--dist'], { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' });
    expect(build.exitCode).toBe(0);
    const packed = Bun.spawnSync(['npm', 'pack', '--dry-run', '--json'], {
      cwd: join(ROOT, 'packages/cli'),
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(packed.exitCode).toBe(0);
    const data = JSON.parse(packed.stdout.toString());
    const paths = data[0].files.map((f: { path: string }) => f.path);
    expect(paths).toContain('dist/cli.js');
    expect(paths).toContain('README.md');
    expect(paths).toContain('package.json');
    expect(paths.some((p: string) => p.startsWith('tests/'))).toBe(false);
  }, 30_000);

  test('the release workflow is gated, pinned and publishes both channels', () => {
    const wf = parse(readFileSync(join(ROOT, '.github/workflows/release.yml'), 'utf8')) as any;
    expect(wf.permissions).toEqual({});
    const job = wf.jobs.release;
    expect(job.permissions).toEqual({ contents: 'write', 'id-token': 'write' });
    for (const step of job.steps) if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
    const runs = job.steps.map((s: any) => s.run ?? '').join('\n');
    expect(runs).toContain('npm publish --provenance --access public');
    for (const target of ['bun-linux-x64', 'bun-linux-arm64', 'bun-darwin-x64', 'bun-darwin-arm64']) {
      expect(runs).toContain(target);
    }
    expect(runs).toContain('v$version');
    expect(runs).toContain('GITHUB_REF_NAME');
    const checkout = job.steps.find((s: any) => String(s.uses ?? '').startsWith('actions/checkout@'));
    expect(checkout.with['fetch-depth']).toBe(0);
    const setupNode = job.steps.find((s: any) => String(s.uses ?? '').startsWith('actions/setup-node@'));
    expect(setupNode).toBeDefined();
    expect(setupNode.uses).toMatch(/@[0-9a-f]{40}$/);
    expect(setupNode.with['node-version']).toBe('24');
    expect(setupNode.with['package-manager-cache']).toBe(false);
    expect(runs).not.toContain('NODE_AUTH_TOKEN');
    expect(runs).not.toContain('NPM_TOKEN');
    expect(runs).not.toContain('npm config set');
    const compile = job.steps.findIndex((s: any) => /Compile the release binaries/.test(s.name ?? ''));
    const publish = job.steps.findIndex((s: any) => /Publish to npm/.test(s.name ?? ''));
    expect(compile).toBeGreaterThan(-1);
    expect(publish).toBeGreaterThan(compile);
    expect(runs).toContain('sha256sum');
    expect(runs).toContain('SHA256SUMS');
  });

  test('the site, README and CHANGELOG document use-practices', () => {
    const site = readFileSync(join(ROOT, 'src/content/docs/how-agents-use-this-site.md'), 'utf8');
    expect(site).toContain('use-practices');
    expect(site).toContain('/plugin install use-practices@agentpractices-marketplace');
    const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    expect(readme).toContain('use-practices');
    expect(readme).toContain('packages/cli/README.md');
    const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
    expect(changelog).toContain('use-practices 1.0.0');
  });
});
