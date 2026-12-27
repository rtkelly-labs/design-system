import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // A static export: the judging harness serves each variant's `out/` from its
  // own port, so a trial costs no Next.js server per side.
  output: 'export',
  // Emit `kanban/index.html` rather than `kanban.html`, so the harness's static
  // server needs no extension rewriting.
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  // The dev indicator badge would mark a live (`url`) variant in a blind trial:
  // a built variant has none, so the badge alone would say which pane is which.
  devIndicators: false,
  experimental: { optimizePackageImports: ['@rtkelly-labs/design-system'] },
  // This folder is its own pnpm root inside the design-system monorepo, with its
  // own lockfile (ADR 0013). Two lockfiles up the tree would otherwise send
  // Next's root inference to the monorepo root, where nothing here is installed.
  // pnpm runs every script from this folder, so the working directory is it.
  turbopack: { root: process.cwd() },
};

// Turbopack caches a compiled page and does not see the plugin's own files, so an
// edit to `mdx/` alone would build the old colours. Its options are part of the
// cache key: a hash of those files recompiles the pages when one changes.
const mdxFiles = readdirSync('mdx').sort().map((file) => readFileSync(path.join('mdx', file)));
const version = createHash('sha256').update(Buffer.concat(mdxFiles)).digest('hex');

// Plugins are named by path or package, not imported: Turbopack cannot take functions.
const withMDX = createMDX({
  options: { remarkPlugins: ['remark-gfm'], rehypePlugins: [[path.resolve('mdx/rehype-post.mjs'), { version }]] },
});

export default withMDX(config);
