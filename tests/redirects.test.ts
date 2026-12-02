// author: Stephen Eaton
import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import config from '../astro.config.mjs';

const redirects: Record<string, string> = (config as { redirects?: Record<string, string> }).redirects ?? {};

test('every redirect target is a real page', () => {
  for (const [from, to] of Object.entries(redirects)) {
    const base = `src/content/docs${to.replace(/\/$/, '')}`;
    const found = ['.md', '.mdx'].some((ext) => existsSync(`${base}${ext}`)) || existsSync(`${base}/index.md`);
    expect(found, `${from} -> ${to} has no page`).toBe(true);
  }
});

test('a moved practice keeps its old URL reachable', () => {
  expect(
    redirects['/software-engineering/ui-design-systems/build-the-decision-not-the-dashboard'],
  ).toBe('/software-engineering/application-design/build-the-decision-not-the-dashboard');
});

test('BP-0144 keeps its old URL after the rename', () => {
  expect(
    redirects['/knowledge-modelling/taxonomy/derive-and-host-a-practice-corpus-for-your-domain'],
  ).toBe('/knowledge-modelling/taxonomy/host-a-practice-corpus-for-your-domain');
});
