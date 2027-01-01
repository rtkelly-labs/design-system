import path from 'node:path';
import mdx from '@mdx-js/rollup';
import type { StorybookConfig } from '@storybook/nextjs-vite';
import tailwindcss from '@tailwindcss/vite';
import remarkGfm from 'remark-gfm';
import rehypePost from '../mdx/rehype-post.mjs';

/**
 * The samples as stories, for the package's Storybook to show beside its own: see `AGENTS.md`, "Storybook". And, in
 * `components/`, the stories of the packages built beside the design system, whose components its own Storybook cannot
 * import: they depend on it.
 */
const config: StorybookConfig = {
  stories: ['../src/stories/*.stories.tsx', '../src/stories/components/*.stories.tsx'],
  framework: '@storybook/nextjs-vite',
  storySorts: [{ order: ['Front pages', ['Shapes', 'Hills', 'Light'], 'Pages', ['Publish', 'Blog', 'Work', 'Operate', 'System', 'Design choices'], 'Packages'] }],
  // The posts, compiled as `next.config.ts` has them.
  viteFinal: (vite) => ({
    ...vite,
    // Tailwind as the package's Storybook has it. As a PostCSS plugin it finds nothing to do here.
    css: { postcss: { plugins: [] } },
    plugins: [
      tailwindcss(),
      { enforce: 'pre', ...mdx({ providerImportSource: path.resolve('src/mdx-components.tsx'), remarkPlugins: [remarkGfm], rehypePlugins: [rehypePost] }) },
      ...(vite.plugins ?? []),
    ],
  }),
};

export default config;
