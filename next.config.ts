import type { NextConfig } from 'next';

const config: NextConfig = {
  // A static export: any static server can host it, and nothing runs per visitor.
  output: 'export',
  // Emit `<page>/index.html` rather than `<page>.html`, so a plain static
  // server resolves a path without extension rewriting.
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  experimental: { optimizePackageImports: ['@rtkelly-labs/design-system'] },
};

export default config;
