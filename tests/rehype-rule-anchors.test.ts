// author: Stephen Eaton
import { expect, test } from 'bun:test';
import rehypeRuleAnchors from '../src/plugins/rehype-rule-anchors.mjs';

const el = (tagName: string, children: any[] = [], properties: any = {}) => ({ type: 'element', tagName, properties, children });
const t = (value: string) => ({ type: 'text', value });
const li = (s: string, ...nested: any[]) => el('li', [t(s), ...nested]);
const run = (children: any[], rule_ids?: string[]) => {
  const tree = { type: 'root', children };
  rehypeRuleAnchors()(tree, { data: { astro: { frontmatter: { rule_ids } } } });
  return tree;
};

test('rules across grouped lists get their IDs in order; nested and later lists do not', () => {
  const nested = el('ol', [li('nested')]);
  const a = li('a', nested), b = li('b'), c = li('c'), later = li('later');
  run([
    el('h2', [t('Rules')]),
    el('h3', [t('Group')]), el('ol', [a, b]),
    el('h3', [t('Next')]), el('ol', [c]),
    el('h2', [t('Procedure')]), el('ol', [later]),
  ], ['R3', 'R1', 'R2']);
  expect([a, b, c].map((x) => x.properties.id)).toEqual(['R3', 'R1', 'R2']);
  expect(nested.children[0].properties.id).toBeUndefined();
  expect(later.properties.id).toBeUndefined();
});

test('a heading wrapped in a div still opens the Rules section', () => {
  const a = li('a');
  run([el('div', [el('h2', [t('Rules')])]), el('ol', [a])], ['R1']);
  expect(a.properties.id).toBe('R1');
});

test('a page without rule_ids is left alone', () => {
  const a = li('a');
  run([el('h2', [t('Rules')]), el('ol', [a])]);
  expect(a.properties.id).toBeUndefined();
});
