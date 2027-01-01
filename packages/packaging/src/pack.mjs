/**
 * Pack a package as pnpm does, and read back what went in.
 *
 * The packed check and the staging both go through here, so the tarball that is
 * checked is made the same way as the one that is staged. pnpm writes the
 * manifest a consumer gets: a `workspace:` range becomes the version of the
 * package it names. npm does not, so a version is always staged from this
 * tarball and never from the folder.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const read = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });

/**
 * @param {string} dir the package's folder
 * @param {string} destination where the tarball goes
 * @returns {{ tarball: string, files: string[], manifest: Record<string, any> }} the tarball, its paths without
 *   `package/`, and the `package.json` inside it
 */
export function pack(dir, destination) {
  const tarball = JSON.parse(read('pnpm', ['pack', '--json', '--pack-destination', destination], dir)).filename;
  const files = read('tar', ['-tzf', tarball], destination)
    .split('\n')
    .filter(Boolean)
    .map((entry) => entry.replace(/^package\//, ''));
  const manifest = JSON.parse(read('tar', ['-xOzf', tarball, 'package/package.json'], destination));
  return { tarball, files, manifest };
}

/**
 * Run something while every package's `package.json` says what the release says,
 * and put each file back as it was, whatever happens.
 *
 * All of them at once, not each as it is packed: pnpm writes a `workspace:`
 * range as the version it reads from the other package's folder at that moment.
 *
 * @template T
 * @param {string[]} dirs the packages' folders
 * @param {(manifest: Record<string, any>) => Record<string, any>} change
 * @param {() => T} run
 * @returns {T}
 */
export function withManifests(dirs, change, run) {
  const files = dirs.map((dir) => path.join(dir, 'package.json'));
  const originals = files.map((file) => readFileSync(file, 'utf8'));
  try {
    files.forEach((file, index) => writeFileSync(file, `${JSON.stringify(change(JSON.parse(originals[index])), null, 2)}\n`));
    return run();
  } finally {
    files.forEach((file, index) => writeFileSync(file, originals[index]));
  }
}
