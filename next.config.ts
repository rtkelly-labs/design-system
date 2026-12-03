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
};

export default config;
