// author: Stephen Eaton
// Rehype plugin: give each rule under "## Rules" an anchor named by its permanent rule ID (#331),
// so https://agentpractices.dev/<page>/#R14 keeps pointing at the same rule when rules are inserted
// or moved. IDs come from the page's `rule_ids` frontmatter, in rule order. `bun run check` makes
// sure their count matches the rules, so this plugin only skips a page that has none.
const text = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(text).join(''));

export default function rehypeRuleAnchors() {
  return (tree, file) => {
    const ids = file.data?.astro?.frontmatter?.rule_ids;
    if (!Array.isArray(ids) || !ids.length) return;
    let inRules = false;
    let next = 0;
    const visit = (node, inItem) => {
      if (node.type === 'element' && node.tagName === 'h2') {
        inRules = text(node).trim() === 'Rules';
        return;
      }
      if (node.type === 'element' && node.tagName === 'ol' && inRules && !inItem) {
        for (const li of node.children ?? []) {
          if (li.type !== 'element' || li.tagName !== 'li') continue;
          if (next < ids.length) li.properties = { ...li.properties, id: String(ids[next++]) };
          li.children?.forEach((c) => visit(c, true));
        }
        return;
      }
      node.children?.forEach((c) => visit(c, inItem || (node.type === 'element' && node.tagName === 'li')));
    };
    visit(tree, false);
  };
}
