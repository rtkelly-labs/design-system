#!/usr/bin/env node
/**
 * Pack the package, and check that the tarball is what `package.json` promises.
 *
 * Everything in this repository links to the package's folder (ADR 0023), where a
 * file missing from `files`, or an `exports` path that names nothing, is still
 * there to be read. A consumer gets the tarball, so this:
 *
 *   1. lists it, and looks for each `files` entry and each path in `exports`,
 *      `bin`, `types` and `style`;
 *   2. refuses anything `files` does not name;
 *   3. installs it with its React and Tailwind peers in an empty project, resolves
 *      each export there and imports the entry in plain Node.
 *
 *   pnpm check:pack            after `pnpm build`
 *   pnpm check:pack --keep     leave the project behind
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const temp = mkdtempSync(path.join(tmpdir(), 'design-system-pack-'));
const read = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

/** Every path a manifest field names: a string, or an object of conditions or names. */
const targets = (field) => (typeof field === 'string' ? [field] : Object.values(field ?? {}).flatMap(targets));
const plain = (file) => file.replace(/^\.\//, '');

const problems = [];
try {
  read('pnpm', ['pack', '--pack-destination', temp], ROOT);
  const tarball = path.join(temp, `${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`);
  const packed = read('tar', ['-tzf', tarball], temp)
    .split('\n')
    .filter(Boolean)
    .map((file) => file.replace(/^package\//, ''));
  const has = new Set(packed);
  const under = (file, entry) => file === entry || file.startsWith(`${entry}/`);

  const wanted = pkg.files.filter((entry) => !entry.startsWith('!'));
  const refused = pkg.files.filter((entry) => entry.startsWith('!')).map((entry) => entry.slice(1));
  for (const entry of wanted) {
    if (!packed.some((file) => under(file, entry))) problems.push(`\`files\` names ${entry}, and the tarball has nothing there`);
  }
  for (const field of ['exports', 'bin', 'types', 'style']) {
    for (const file of targets(pkg[field]).map(plain)) {
      if (!has.has(file)) problems.push(`\`${field}\` names ${file}, which is not in the tarball`);
    }
  }
  for (const file of packed) {
    if (file === 'package.json') continue;
    if (!wanted.some((entry) => under(file, entry)) || refused.some((entry) => under(file, entry))) {
      problems.push(`${file} is in the tarball, and \`files\` does not name it`);
    }
  }

  // With a file missing, the install only says the same thing less clearly.
  if (!problems.length) {
    const project = path.join(temp, 'consumer');
    mkdirSync(project);
    writeFileSync(
      path.join(project, 'package.json'),
      JSON.stringify({
        name: 'consumer',
        private: true,
        type: 'module',
        dependencies: { ...pkg.peerDependencies, [pkg.name]: `file:${tarball}` },
      }),
    );
    // A workspace of its own, so pnpm looks no further up.
    writeFileSync(path.join(project, 'pnpm-workspace.yaml'), "packages: ['.']\nminimumReleaseAge: 0\nallowBuilds:\n  esbuild: false\n");
    read('pnpm', ['install', '--prefer-offline'], project);
    const paths = Object.keys(pkg.exports).map((key) => pkg.name + key.slice(1));
    writeFileSync(
      path.join(project, 'import.mjs'),
      `import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const lost = ${JSON.stringify(paths)}.filter((name) => !existsSync(fileURLToPath(import.meta.resolve(name))));
if (lost.length) throw new Error('these exports resolve to no file: ' + lost.join(', '));
const { Button } = await import(${JSON.stringify(pkg.name)});
if (!Button) throw new Error('the entry has no Button');
`,
    );
    try {
      read(process.execPath, ['import.mjs'], project);
    } catch {
      problems.push('the installed package does not import; the error is above');
    }
  }
  if (!problems.length) console.log(`check:pack: ${packed.length} files, every promised path is there, and it installs and imports.`);
} finally {
  if (process.argv.includes('--keep')) console.log(`Kept ${temp}`);
  else rmSync(temp, { recursive: true, force: true });
}

if (problems.length) {
  console.error(`check:pack: ${pkg.name} does not pack as its package.json says.\n${problems.map((one) => `  - ${one}`).join('\n')}`);
  process.exit(1);
}
