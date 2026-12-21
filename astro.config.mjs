// author: Stephen Eaton
// Astro + Starlight configuration. Sidebar and llms-txt sets are derived from taxonomy/domains.yaml.
import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLlmsTxt from 'starlight-llms-txt';
import rehypeRfc2119 from './src/plugins/rehype-rfc2119.mjs';
import rehypeRuleAnchors from './src/plugins/rehype-rule-anchors.mjs';
import { loadTaxonomy, dirOf } from './scripts/lib/taxonomy.ts';
import { BASE_URL } from './scripts/lib/site.ts';

const t = loadTaxonomy('taxonomy');
const DOCS = 'src/content/docs';
const tops = t.concepts.filter((c) => !c.broader && c.status !== 'deprecated');
const hasContent = (dir) => existsSync(`${DOCS}/${dir}`);
const domainGroups = tops
  .filter((c) => hasContent(dirOf(t, c.id)))
  .map((top) => ({
    label: top.label,
    collapsed: true,
    items: t.concepts
      .filter((c) => c.broader === top.id && hasContent(dirOf(t, c.id)))
      .map((sub) => ({ label: sub.label, items: [{ autogenerate: { directory: dirOf(t, sub.id) } }] })),
  }));

// A practice that moves keeps its old URL reachable. Add an entry whenever a page changes folder,
// and point it at the new path without a trailing slash.
const redirects = {
  '/software-engineering/ui-design-systems/build-the-decision-not-the-dashboard':
    '/software-engineering/application-design/build-the-decision-not-the-dashboard',
  '/knowledge-modelling/taxonomy/derive-and-host-a-practice-corpus-for-your-domain':
    '/knowledge-modelling/taxonomy/host-a-practice-corpus-for-your-domain',
};

export default defineConfig({
  site: BASE_URL,
  base: new URL(BASE_URL).pathname,
  redirects,
  markdown: { rehypePlugins: [rehypeRfc2119, rehypeRuleAnchors] },
  integrations: [
    starlight({
      title: 'Agent Best Practices',
      description: 'Canonical, versioned best practices for AI agents. Agents start at llms.txt or catalog.json.',
      social: [],
      editLink: { baseUrl: 'https://github.com/madeinoz67/agentpractices/edit/main/' },
      lastUpdated: true,
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: new URL('og.png', BASE_URL).href } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1280' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '640' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Agent Best Practices — the rules AI agents check before they act.' } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: new URL('og.png', BASE_URL).href } },
      ],
      customCss: [
        '@fontsource/ibm-plex-sans/400.css', '@fontsource/ibm-plex-sans/600.css', '@fontsource/ibm-plex-sans/700.css',
        '@fontsource/ibm-plex-mono/400.css', '@fontsource/ibm-plex-mono/600.css',
        './src/styles/theme.css',
      ],
      components: { PageTitle: './src/components/PageTitle.astro', SocialIcons: './src/components/SocialIcons.astro', MarkdownContent: './src/components/MarkdownContent.astro' },
      sidebar: [
        { label: 'Start here', items: ['index', 'how-agents-use-this-site', { label: 'Contributing', items: [{ autogenerate: { directory: 'contributing' } }] }] },
        ...domainGroups,
      ],
      plugins: [
        starlightLlmsTxt({
          projectName: 'Agent Best Practices',
          rawContent: true,
          customSets: tops.map((c) => ({ label: c.label, paths: [`${dirOf(t, c.id)}/**`], description: `all ${c.label} practices` })),
        }),
      ],
    }),
  ],
});
