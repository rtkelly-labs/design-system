#!/usr/bin/env node
/**
 * The one version every published package has.
 *
 * They are released together, also a package nothing changed in, so there is one
 * number to bump and one command that bumps it:
 *
 *   pnpm version:set 0.21.0     write it to every published package.json
 *   pnpm version:check          fail if they differ
 *
 * A dependency between two of them is a `workspace:` range, so it needs no edit:
 * packing writes the version in.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { publishablePackages, sharedVersion } from './packages.mjs';

/** A version npm accepts: `1.2.3`, or `1.2.3-dev.4.abc1234`. No ranges and no `v`. */
export const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

/**
 * A `package.json` with its version replaced and nothing else touched: the same
 * order, indentation and last line.
 */
export function withVersion(text, version) {
  if (!VERSION.test(version)) throw new Error(`"${version}" is not a version. Write it as 1.2.3.`);
  let found = false;
  // The first `version` at the top level, which is two spaces in.
  const next = text.replace(/^( {2}"version":\s*")[^"]*(")/m, (_, before, after) => {
    found = true;
    return `${before}${version}${after}`;
  });
  if (!found) throw new Error('This package.json has no top-level "version".');
  return next;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, version] = process.argv.slice(2);
  const packages = publishablePackages();
  if (command === 'set' && version) {
    for (const pkg of packages) {
      const file = path.join(pkg.dir, 'package.json');
      try {
        writeFileSync(file, withVersion(readFileSync(file, 'utf8'), version));
      } catch (error) {
        console.error(`${pkg.name}: ${error.message}`);
        process.exit(1);
      }
      console.log(`${pkg.name} ${pkg.manifest.version} -> ${version}`);
    }
  } else if (command === 'check') {
    const { version: shared, problem } = sharedVersion(packages);
    if (problem) {
      console.error(problem);
      process.exit(1);
    }
    console.log(`${packages.length} published packages, all at ${shared}: ${packages.map((one) => one.name).join(', ')}`);
  } else {
    console.error('Usage: version.mjs set <x.y.z> | check');
    process.exit(2);
  }
}
