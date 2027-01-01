import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Resolve the design-system package name from `root/package.json` so pre-rename checkouts work too. */
function designSystemPackageName(root: string): string {
  const pkgPath = path.join(root, 'package.json');
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { dependencies?: Record<string, string> };
    const match = Object.keys(pkg.dependencies ?? {}).find((name) => name.endsWith('/design-system'));
    if (match) return match;
  }
  return '@umbound/design-system';
}

/**
 * The theme levels the installed design-system ships, read from its exports map
 * (`./tokens/<level>.tokens.json`) rather than listed here, so a level added or
 * removed upstream is accepted or refused without a change in this repo.
 *
 * Read by path: the package's exports map does not expose `package.json`.
 */
export function installedLevels(root: string): string[] {
  const manifest = path.join(root, 'node_modules', designSystemPackageName(root), 'package.json');
  const exports = JSON.parse(readFileSync(manifest, 'utf8')).exports as Record<string, unknown>;
  return Object.keys(exports).flatMap((key) => /^\.\/tokens\/([a-z]+)\.tokens\.json$/.exec(key)?.[1] ?? []);
}
