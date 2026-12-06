// author: Stephen Eaton
// Build the CLI once and ship the same bytes to npm (dist/) and the use-practices plugin.
// Usage: bun scripts/build-cli.ts [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const ENTRY = join(ROOT, 'packages/cli/src/cli.ts');
const DIST = join(ROOT, 'packages/cli/dist/cli.js');
const PLUGIN = join(ROOT, 'plugins/use-practices/skills/use-practices/scripts/agentpractices.js');
const CHECK = Bun.argv.includes('--check');
const SHEBANG = '#!/usr/bin/env bun\n';

async function build(): Promise<string> {
  const result = await Bun.build({
    entrypoints: [ENTRY],
    target: 'bun',
    format: 'esm',
    minify: false,
  });
  if (!result.success || !result.outputs.length) {
    for (const log of result.logs) console.error(log);
    throw new Error('Bun.build failed');
  }
  const text = await result.outputs[0].text();
  return text.startsWith('#!') ? text : SHEBANG + text;
}

const text = await build();

if (CHECK) {
  const committed = existsSync(PLUGIN) ? readFileSync(PLUGIN, 'utf8') : '';
  if (committed !== text) {
    console.error('cli:build --check: the committed plugin bundle is stale; run `bun scripts/build-cli.ts`');
    process.exit(1);
  }
  console.log('cli:build --check: the plugin bundle matches the source');
  process.exit(0);
}

mkdirSync(dirname(DIST), { recursive: true });
mkdirSync(dirname(PLUGIN), { recursive: true });
writeFileSync(DIST, text);
writeFileSync(PLUGIN, text);
console.log(`cli:build: wrote ${DIST} and ${PLUGIN} (${text.length} bytes)`);
