// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

const HEAD = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const PREV = execFileSync('git', ['rev-parse', 'HEAD~1'], { encoding: 'utf8' }).trim();

const HASH = 'sha256:' + 'a'.repeat(64);
const SCHEMA = 'https://agentpractices.dev/rules.schema.json';

const identity = (commit: string, count = 1) => ({
  commit, generated: '2026-12-04T00:00:00.000Z', corpus_version: '1.0.0', count, identity: 'sha256:fixture',
});

/** A site fixture: deploy.json (or 404), llms.txt, catalog.json, rules.json and its schema (or 404), and one practice page. */
const serve = (deploy: object | null, opts: { mdMissing?: boolean; catalogCount?: number; rulesVersion?: string; rulesMissing?: boolean; schemaMissing?: boolean } = {}) => {
  let base = '';
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname;
      if (path === '/deploy.json') return deploy ? Response.json(deploy) : new Response('not found', { status: 404 });
      if (path === '/llms.txt') return new Response('# Agent Best Practices\n\n> d\n');
      if (path === '/catalog.json') return Response.json({ count: opts.catalogCount ?? 1, practices: [{ id: 'BP-9001', version: '1.0.0', content_hash: HASH, md_url: `${base}BP-9001.md` }] });
      if (path === '/rules.schema.json') return opts.schemaMissing ? new Response('not found', { status: 404 }) : Response.json({ $id: SCHEMA });
      if (path === '/rules.json') return opts.rulesMissing
        ? new Response('not found', { status: 404 })
        : Response.json({
          $schema: SCHEMA, version: 2, count: 1, rule_count: 1,
          practices: [{ id: 'BP-9001', version: opts.rulesVersion ?? '1.0.0', content_hash: HASH, rules: [{ n: 1, id: 'BP-9001.R1' }], retired: [] }],
        });
      if (path === '/BP-9001.md') return opts.mdMissing
        ? new Response('not found', { status: 404 })
        : new Response('---\n---\n\n## Rules\n\n1. **MUST** x.\n');
      return new Response('not found', { status: 404 });
    },
  });
  base = `http://localhost:${server.port}/`;
  return { server, base };
};

const run = async (base: string, ...args: string[]) => {
  const p = Bun.spawn(['bun', 'scripts/verify-deploy.ts', '--base', base, '--retries', '1', '--interval', '0', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { out, err, code };
};

test('the deployed commit and the smoke checks pass', async () => {
  const { server, base } = serve(identity(HEAD));
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.out);
    expect(j.ok).toBe(true);
    expect(j.commit).toBe(HEAD);
    expect(j.checks.length).toBe(5);
    expect(j.checks).toContain('rules.json');
  } finally { server.stop(true); }
});

test('a different deployed commit fails', async () => {
  const { server, base } = serve(identity(PREV));
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
    expect(r.err).toContain('is not');
  } finally { server.stop(true); }
});

test('a missing practice page fails the smoke check', async () => {
  const { server, base } = serve(identity(HEAD), { mdMissing: true });
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
    expect(r.err).toContain('HTTP 404');
  } finally { server.stop(true); }
});

test('a catalog count that disagrees with deploy.json fails', async () => {
  const { server, base } = serve(identity(HEAD), { catalogCount: 2 });
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
    expect(r.err).toContain('deploy.json says 1');
  } finally { server.stop(true); }
});

test('a stale rules.json with the right count fails', async () => {
  const { server, base } = serve(identity(HEAD), { rulesVersion: '0.9.0' });
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
    expect(r.err).toContain('BP-9001 is 0.9.0; catalog.json says 1.0.0');
  } finally { server.stop(true); }
});

test('a missing rules.schema.json fails', async () => {
  const { server, base } = serve(identity(HEAD), { schemaMissing: true });
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
    expect(r.err).toContain('rules.schema.json');
  } finally { server.stop(true); }
});

test('a missing rules.json fails', async () => {
  const { server, base } = serve(identity(HEAD), { rulesMissing: true });
  try {
    const r = await run(base, '--expect', HEAD);
    expect(r.code).toBe(1);
  } finally { server.stop(true); }
});

test('preflight refuses to replace a newer live commit', async () => {
  const { server, base } = serve(identity(HEAD));
  try {
    const r = await run(base, '--preflight', '--expect', PREV);
    expect(r.code).toBe(1);
    expect(r.err).toContain('refusing');
  } finally { server.stop(true); }
});

test('preflight accepts the same commit, and accepts no live identity', async () => {
  const same = serve(identity(HEAD));
  try {
    expect((await run(same.base, '--preflight', '--expect', HEAD)).code).toBe(0);
  } finally { same.server.stop(true); }
  const none = serve(null);
  try {
    const r = await run(none.base, '--preflight', '--expect', HEAD);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out).note).toContain('no live identity');
  } finally { none.server.stop(true); }
});
