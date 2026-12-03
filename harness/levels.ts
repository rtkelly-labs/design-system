import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The theme levels the installed design-system ships, read from its exports map
 * (`./tokens/<level>.tokens.json`) rather than listed here, so a level added or
 * removed upstream is accepted or refused without a change in this repo.
 *
 * Read by path: the package's exports map does not expose `package.json`.
 */
export function installedLevels(root: string): string[] {
  const manifest = path.join(root, 'node_modules/@rtkelly-labs/design-system/package.json');
  const exports = JSON.parse(readFileSync(manifest, 'utf8')).exports as Record<string, unknown>;
  return Object.keys(exports).flatMap((key) => /^\.\/tokens\/([a-z]+)\.tokens\.json$/.exec(key)?.[1] ?? []);
}
