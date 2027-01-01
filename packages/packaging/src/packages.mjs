#!/usr/bin/env node
/**
 * Which packages are published, in what order, and what each must say about itself.
 *
 * A package is published when it is a folder in `packages/` whose `package.json`
 * is not `"private": true`. That is the whole list, and it is written nowhere
 * else: the build, the version, the packed check, the staging and
 * `check:governance` all ask here. They are built and staged with a package
 * after the ones it depends on.
 *
 * Nothing here needs an install: the publish workflow asks before it has one.
 *
 *   node packages/packaging/src/packages.mjs list
 *   node packages/packaging/src/packages.mjs run <script> [arguments]   in each, in order
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '../../..');
/** The name the shared build is imported by, read from its own manifest. */
export const PACKAGING_NAME = JSON.parse(readFileSync(path.join(HERE, '../package.json'), 'utf8')).name;

const DEPENDENCY_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies', 'devDependencies'];

/**
 * @typedef {object} Package
 * @property {string} name
 * @property {string} dir absolute
 * @property {string} directory relative to the repository, as `repository.directory` writes it
 * @property {Record<string, any>} manifest
 */

/**
 * Every folder in `packages/` with a `package.json`.
 * @returns {Package[]}
 */
export function workspacePackages(repoRoot = REPO_ROOT) {
  const parent = path.join(repoRoot, 'packages');
  return readdirSync(parent)
    .sort()
    .filter((entry) => existsSync(path.join(parent, entry, 'package.json')))
    .map((entry) => {
      const manifest = JSON.parse(readFileSync(path.join(parent, entry, 'package.json'), 'utf8'));
      return { name: manifest.name, dir: path.join(parent, entry), directory: `packages/${entry}`, manifest };
    });
}

/** The dependencies a manifest has on the other packages named, in every field. */
export function siblingDependencies(manifest, names) {
  return DEPENDENCY_FIELDS.flatMap((field) =>
    Object.entries(manifest[field] ?? {})
      .filter(([name]) => names.includes(name) && name !== manifest.name)
      .map(([name, range]) => ({ field, name, range })),
  );
}

/**
 * A package after everything it depends on, and by name where that does not decide.
 * @template {{ name: string, manifest: Record<string, any> }} T
 * @param {T[]} packages
 * @returns {T[]}
 */
export function inDependencyOrder(packages) {
  const names = packages.map((one) => one.name);
  const waiting = [...packages].sort((a, b) => a.name.localeCompare(b.name));
  const ordered = [];
  while (waiting.length) {
    const placed = new Set(ordered.map((one) => one.name));
    const next = waiting.findIndex((one) => siblingDependencies(one.manifest, names).every((dep) => placed.has(dep.name)));
    if (next === -1) throw new Error(`These packages depend on each other in a circle: ${waiting.map((one) => one.name).join(', ')}`);
    ordered.push(...waiting.splice(next, 1));
  }
  return ordered;
}

/**
 * The published packages, each after the ones it depends on.
 * @param {Package[]} [packages]
 */
export function publishablePackages(packages = workspacePackages()) {
  return inDependencyOrder(packages.filter((one) => one.manifest.private !== true));
}

/** The one version, or a sentence saying which packages disagree. */
export function sharedVersion(packages) {
  const versions = new Set(packages.map((one) => one.manifest.version));
  if (versions.size === 1) return { version: [...versions][0] };
  return {
    problem:
      `The published packages are released together at one version, and these differ: ` +
      `${packages.map((one) => `${one.name} ${one.manifest.version}`).join(', ')}. Set them all with \`pnpm version:set <x.y.z>\`.`,
  };
}

/** Every path an `exports` entry can resolve to, with the conditions that lead there. */
function exportTargets(entry, conditions = []) {
  if (typeof entry === 'string') return [{ target: entry, conditions }];
  return Object.entries(entry ?? {}).flatMap(([condition, inner]) => exportTargets(inner, [...conditions, condition]));
}

/**
 * What a published package's manifest must hold for the one build, the one
 * packed check and the one release to work on it.
 *
 * @param {Package[]} packages the published packages
 * @param {(pkg: Package) => string | null} tsupConfig the text of a package's `tsup.config.ts`, or null without one
 * @returns {string[]} what is wrong, each naming its package
 */
export function manifestProblems(packages, tsupConfig) {
  const problems = [];
  const { problem } = sharedVersion(packages);
  if (problem) problems.push(problem);
  const names = packages.map((one) => one.name);

  for (const pkg of packages) {
    const { manifest } = pkg;
    const say = (text) => problems.push(`${pkg.name}: ${text}`);

    const config = tsupConfig(pkg);
    if (!/\btsup\b/.test(manifest.scripts?.build ?? '')) say('`build` does not run `tsup`. Every published package is built by tsup with the shared preset.');
    if (config === null) say('has no `tsup.config.ts`.');
    else if (!config.includes(`from '${PACKAGING_NAME}'`) || !/\bdefinePackage\(/.test(config)) {
      say(`\`tsup.config.ts\` does not build with \`definePackage\` from \`${PACKAGING_NAME}\`, so it is built some other way.`);
    }
    if (!/packaging\/src\/check-pack\.mjs\b/.test(manifest.scripts?.['check:pack'] ?? '')) {
      say('has no `check:pack` script that runs the shared packed check (`node ../packaging/src/check-pack.mjs`).');
    }

    if (manifest.type !== 'module') say('`type` is not `module`. Published packages are ES modules only (ADR 0022).');
    for (const field of ['main', 'module']) {
      if (manifest[field]) say(`has a \`${field}\` field. \`exports\` is the only way in, and there is no CommonJS build.`);
    }
    if (manifest.publishConfig?.access !== 'public') say('`publishConfig.access` is not `public`. A scoped package is private on npm without it.');
    if (!manifest.repository?.url) say('has no `repository.url`. npm checks it against the repository that staged the version.');
    if (manifest.repository?.directory !== pkg.directory) say(`\`repository.directory\` is not \`${pkg.directory}\`.`);
    if (!Array.isArray(manifest.files) || !manifest.files.includes('dist')) say('`files` does not name `dist`.');

    const javascript = exportTargets(manifest.exports).filter(({ target }) => /\.[cm]?js$/.test(target));
    if (!manifest.exports?.['.']) say('`exports` has no `.` entry.');
    for (const key of Object.keys(manifest.exports ?? {})) {
      const targets = exportTargets(manifest.exports[key]);
      if (!targets.some(({ target }) => /\.[cm]?js$/.test(target))) continue;
      const entry = manifest.exports[key];
      if (typeof entry === 'string' || typeof entry.types !== 'string' || typeof entry.default !== 'string') {
        say(`\`exports["${key}"]\` is JavaScript and needs a \`types\` and a \`default\` condition.`);
      }
    }
    for (const { target, conditions } of javascript) {
      if (conditions.includes('require') || /\.cjs$/.test(target)) say(`\`exports\` offers ${target} to \`require\`. There is no CommonJS build.`);
    }
    if (typeof manifest.types !== 'string') say('has no top-level `types`.');

    // The stylesheet the build writes and the one a consumer can import are the same file, or neither is there.
    const writesUtilities = config !== null && /\butilities:\s*true\b/.test(config);
    const exportsUtilities = manifest.exports?.['./styles.css'] === './dist/styles.css';
    if (writesUtilities && !exportsUtilities) {
      say('builds with `utilities: true`, and `exports["./styles.css"]` is not `./dist/styles.css`. A consumer could not import the stylesheet that has its components styled.');
    }
    const { sideEffects } = manifest;
    if (writesUtilities && (sideEffects === false || (Array.isArray(sideEffects) && !sideEffects.includes('**/*.css')))) {
      say('builds with `utilities: true`, and `sideEffects` does not name `**/*.css`. A bundler drops a stylesheet it is told has no effect.');
    }

    for (const { field, name, range } of siblingDependencies(manifest, names)) {
      if (!range.startsWith('workspace:')) {
        say(`\`${field}\` asks for ${name} as \`${range}\`. Between packages here it is a \`workspace:\` range, which packing writes as the shared version.`);
      }
    }
  }
  return problems;
}

/** What the rules above are held against: each published package, and its `tsup.config.ts`. */
export function checkManifests(repoRoot = REPO_ROOT) {
  const packages = publishablePackages(workspacePackages(repoRoot));
  const problems = manifestProblems(packages, (pkg) => {
    const file = path.join(pkg.dir, 'tsup.config.ts');
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  });
  return { packages, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, script, ...rest] = process.argv.slice(2);
  const packages = publishablePackages();
  if (command === 'list') {
    for (const pkg of packages) console.log(`${pkg.name}@${pkg.manifest.version}  ${pkg.directory}`);
  } else if (command === 'run' && script) {
    for (const pkg of packages) {
      console.log(`\n${pkg.name}: pnpm ${script}`);
      try {
        execFileSync('pnpm', ['run', script, ...rest], { cwd: pkg.dir, stdio: 'inherit' });
      } catch {
        // The command printed why. A later package is not built on a failed one.
        process.exit(1);
      }
    }
  } else {
    console.error('Usage: packages.mjs list | run <script> [arguments]');
    process.exit(2);
  }
}
