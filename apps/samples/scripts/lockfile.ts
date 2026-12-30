/**
 * The design-system's own entries in `pnpm-lock.yaml`, taken out.
 *
 * The lockfile holds a checksum of the tarball, and the tarball is new on every
 * build. pnpm 9 calls that a broken lockfile: it drops every pin, resolves the
 * whole tree again and writes the result into `package.json` too. A release
 * somewhere else could then fail our build. With only these entries gone, pnpm
 * resolves the design-system and what it needs, and keeps the rest as locked.
 */
export function withoutPackage(lockfile: string, name: string): string {
  const key = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  // Its line under `importers`, then its blocks under `packages` and `snapshots`.
  return lockfile
    .replace(new RegExp(`^ {6}'${key}':\\n(?: {8}.*\\n)+`, 'gm'), '')
    .replace(new RegExp(`^ {2}'${key}@.*:\\n(?: {4}.*\\n)+\\n?`, 'gm'), '');
}
