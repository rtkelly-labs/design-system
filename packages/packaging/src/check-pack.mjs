#!/usr/bin/env node
/**
 * Pack a published package, and check that the tarball is what `package.json` promises.
 *
 * Everything in this repository links to a package's folder (ADR 0023), where a
 * file missing from `files`, or an `exports` path that names nothing, is still
 * there to be read. A consumer gets the tarball, so this:
 *
 *   1. lists it, and looks for each `files` entry and each path in `exports`,
 *      `bin`, `types` and `style`;
 *   2. refuses anything `files` does not name, and a `workspace:` range left in
 *      the packed manifest;
 *   3. installs it in an empty project, with the peers it requires and the
 *      packages here it depends on, also packed; resolves each export there,
 *      imports each JavaScript entry in plain Node and asks each command for
 *      its `--help`.
 *
 * The same check for every published package. Run in the package's folder:
 *
 *   pnpm check:pack            after `pnpm build`
 *   pnpm check:pack --keep     leave the project behind
 *
 * and from the root, `pnpm check:pack` runs it in each of them.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pack } from './pack.mjs';
import { publishablePackages } from './packages.mjs';

/** Every path a manifest field names: a string, or an object of conditions or names. */
const targets = (field) => (typeof field === 'string' ? [field] : Object.values(field ?? {}).flatMap(targets));
const plain = (file) => file.replace(/^\.\//, '');
const under = (file, entry) => file === entry || file.startsWith(`${entry}/`);
const RUNTIME_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies'];

/**
 * What a tarball has that its manifest does not promise, and the reverse.
 * @param {Record<string, any>} manifest the `package.json` inside the tarball
 * @param {string[]} files the tarball's paths, without `package/`
 */
export function tarballProblems(manifest, files) {
  const problems = [];
  const has = new Set(files);
  const wanted = (manifest.files ?? []).filter((entry) => !entry.startsWith('!'));
  const refused = (manifest.files ?? []).filter((entry) => entry.startsWith('!')).map((entry) => entry.slice(1));
  for (const entry of wanted) {
    if (!files.some((file) => under(file, entry))) problems.push(`\`files\` names ${entry}, and the tarball has nothing there`);
  }
  for (const field of ['exports', 'bin', 'types', 'style']) {
    for (const file of targets(manifest[field]).map(plain)) {
      if (!has.has(file)) problems.push(`\`${field}\` names ${file}, which is not in the tarball`);
    }
  }
  for (const file of files) {
    if (file === 'package.json') continue;
    if (!wanted.some((entry) => under(file, entry)) || refused.some((entry) => under(file, entry))) {
      problems.push(`${file} is in the tarball, and \`files\` does not name it`);
    }
  }
  for (const field of [...RUNTIME_FIELDS, 'devDependencies']) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      if (String(range).startsWith('workspace:')) problems.push(`\`${field}\` still asks for ${name} as \`${range}\`, which only this repository can resolve`);
    }
  }
  return problems;
}

/** The peers a consumer has to install: every one not marked optional. */
export function requiredPeers(manifest) {
  return Object.fromEntries(
    Object.entries(manifest.peerDependencies ?? {}).filter(([name]) => manifest.peerDependenciesMeta?.[name]?.optional !== true),
  );
}

/** The packages here that a consumer of `pkg` also installs: what it depends on, and what those do. */
export function siblingsOf(pkg, packages) {
  const found = new Map();
  const visit = (one) => {
    for (const field of RUNTIME_FIELDS) {
      for (const name of Object.keys(one.manifest[field] ?? {})) {
        const sibling = packages.find((other) => other.name === name);
        if (!sibling || sibling.name === pkg.name || found.has(name)) continue;
        found.set(name, sibling);
        visit(sibling);
      }
    }
  };
  visit(pkg);
  return [...found.values()];
}

/** The script the consumer project runs: every export resolves, every entry imports. */
function importScript(name, manifest) {
  const keys = Object.keys(manifest.exports ?? {});
  const paths = keys.map((key) => name + key.slice(1));
  const entries = keys
    .filter((key) => targets(manifest.exports[key]).some((file) => /\.js$/.test(file)))
    .map((key) => name + key.slice(1));
  return `import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const lost = ${JSON.stringify(paths)}.filter((name) => !existsSync(fileURLToPath(import.meta.resolve(name))));
if (lost.length) throw new Error('these exports resolve to no file: ' + lost.join(', '));
for (const entry of ${JSON.stringify(entries)}) {
  const names = Object.keys(await import(entry));
  if (!names.length) throw new Error(entry + ' imports, and exports nothing');
}
`;
}

function main() {
  const dir = process.cwd();
  const packages = publishablePackages();
  const pkg = packages.find((one) => one.dir === dir);
  if (!pkg) {
    console.error(`check:pack: ${dir} is not a published package. Run it in one of: ${packages.map((one) => one.directory).join(', ')}`);
    process.exit(2);
  }
  const read = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const temp = mkdtempSync(path.join(tmpdir(), 'check-pack-'));
  const problems = [];
  try {
    const packed = pack(pkg.dir, temp);
    problems.push(...tarballProblems(packed.manifest, packed.files));
    if (packed.manifest.version !== pkg.manifest.version) problems.push(`the tarball is version ${packed.manifest.version}, and package.json says ${pkg.manifest.version}`);

    // With a file missing, the install only says the same thing less clearly.
    if (!problems.length) {
      const siblings = siblingsOf(pkg, packages).map((sibling) => ({ ...sibling, packed: pack(sibling.dir, temp) }));
      const project = path.join(temp, 'consumer');
      mkdirSync(project);
      writeFileSync(
        path.join(project, 'package.json'),
        JSON.stringify({
          name: 'consumer',
          private: true,
          type: 'module',
          dependencies: {
            ...Object.assign({}, ...siblings.map((sibling) => requiredPeers(sibling.packed.manifest))),
            ...requiredPeers(packed.manifest),
            ...Object.fromEntries(siblings.map((sibling) => [sibling.name, `file:${sibling.packed.tarball}`])),
            [pkg.name]: `file:${packed.tarball}`,
          },
        }),
      );
      // A workspace of its own, so pnpm looks no further up. An optional peer stays absent, as it is for a consumer.
      writeFileSync(
        path.join(project, 'pnpm-workspace.yaml'),
        "packages: ['.']\nminimumReleaseAge: 0\nautoInstallPeers: false\nallowBuilds:\n  esbuild: false\n",
      );
      read('pnpm', ['install', '--prefer-offline'], project);
      writeFileSync(path.join(project, 'import.mjs'), importScript(pkg.name, packed.manifest));
      try {
        read(process.execPath, ['import.mjs'], project);
      } catch {
        problems.push('the installed package does not import; the error is above');
      }
      const commands = typeof packed.manifest.bin === 'string' ? [pkg.name.split('/').pop()] : Object.keys(packed.manifest.bin ?? {});
      for (const command of commands) {
        try {
          // Its help, by the name a consumer types. The exit code is the command's own business.
          const help = execFileSync(path.join(project, 'node_modules/.bin', command), ['--help'], { cwd: project, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
          if (!help.includes(command)) problems.push(`\`${command} --help\` ran, and did not print its usage`);
        } catch (error) {
          if (!String(error.stdout ?? '').includes(command)) problems.push(`\`${command} --help\` does not run; the error is above`);
        }
      }
      if (!problems.length) {
        console.log(
          `check:pack: ${pkg.name}@${packed.manifest.version}: ${packed.files.length} files, every promised path is there, and it installs and imports` +
            `${commands.length ? `, and ${commands.join(' and ')} runs` : ''}.`,
        );
      }
    }
  } finally {
    if (process.argv.includes('--keep')) console.log(`Kept ${temp}`);
    else rmSync(temp, { recursive: true, force: true });
  }

  if (problems.length) {
    console.error(`check:pack: ${pkg.name} does not pack as its package.json says.\n${problems.map((one) => `  - ${one}`).join('\n')}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
