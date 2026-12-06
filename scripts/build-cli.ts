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
const DIST_ONLY = Bun.argv.includes('--dist');
const SHEBANG = '#!/usr/bin/env bun\n';

/**
 * Bun writes the module path as a comment above each bundled file. A symlinked node_modules
 * changes those lines without changing the program, so drop them before comparing or shipping.
 */
function normalizeBundle(text: string): string {
  return text.split('\n').filter((line) => !/^\/\/\s+.*node_modules[\\/]/.test(line)).join('\n');
}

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

const text = normalizeBundle(await build());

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
writeFileSync(DIST, text);
if (!DIST_ONLY) {
  mkdirSync(dirname(PLUGIN), { recursive: true });
  writeFileSync(PLUGIN, text);
}
console.log(`cli:build: wrote ${DIST}${DIST_ONLY ? '' : ` and ${PLUGIN}`} (${text.length} bytes)`);
