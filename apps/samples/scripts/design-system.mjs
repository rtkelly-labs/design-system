/**
 * Installs `@rtkelly-labs/design-system` the way every consumer gets it: as the
 * tarball `npm publish` uploads, installed by the package manager into
 * `node_modules` with its dependencies resolved here.
 *
 * Every source ends as that tarball, at `temp/design-system.tgz`, the path
 * `package.json` depends on, so an npm release, a design-system commit and a
 * checkout you are editing are consumed identically: the same `files`
 * allow-list, the same exports map, the same `styles.css`, the same peer
 * dependencies.
 *
 * The samples live in the design-system monorepo (`apps/samples`) but outside
 * its pnpm workspace, so the default source is `local`: the package in this same
 * checkout (`../../packages/design-system`), built and packed. A workspace link
 * would skip the `files` allow-list and bring a second React (ADR 0013).
 *
 *   node scripts/design-system.mjs               # the source in package.json `config.designSystem` (local)
 *   node scripts/design-system.mjs local         # packages/design-system in this checkout, uncommitted edits included
 *   node scripts/design-system.mjs npm:0.21.0    # a published version (any npm spec: npm:latest, npm:dev)
 *   node scripts/design-system.mjs git:<ref>     # any design-system branch, tag or commit, as pushed
 *   node scripts/design-system.mjs path:<dir>    # another design-system checkout, uncommitted edits included
 *   node scripts/design-system.mjs --pin <spec>  # print the source pinned to what it names now; install nothing
 *   node scripts/design-system.mjs --parity [v]  # check git:v<v> packs to the registry's <v> (default: latest)
 *
 * `--pin` turns a moving name into a fixed one (`git:origin/main` into
 * `git:<sha>`, `npm:latest` into `npm:0.21.0`), so the judging harness can key
 * a cached variant build by what it was built against. `local` and `path:` do
 * not pin: the harness keys a `local` variant by its own commit instead.
 *
 * `npm:` downloads the registry's own tarball (`npm pack <spec>`), byte for byte
 * what `pnpm add` would fetch. `local`, `git:` and `path:` build the package the
 * way the publish workflow does (`pnpm build`, which `prepublishOnly` runs) and
 * pack it with `npm pack`, the tool that workflow publishes with.
 *
 * Git builds are cached by commit outside every checkout
 * (`~/.cache/design-system-samples`, or `DS_SAMPLES_CACHE`): one blobless clone
 * and one detached worktree per commit, packed once.
 *
 * `--parity` is the evidence that the two paths agree: it builds and packs the
 * release tag from git and compares every file, by content, with the tarball the
 * registry serves for that version. Any difference (a file in one and not the
 * other, or the same path with other bytes) fails it.
 *
 * `temp/design-system.json` records what was installed; `scripts/build-info.mjs`
 * reports it to the judging harness.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutPackage } from './lockfile.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The monorepo checkout these samples sit in (`apps/samples` → its root). */
const MONOREPO = path.resolve(ROOT, '..', '..');
const CACHE = process.env.DS_SAMPLES_CACHE ?? path.join(homedir(), '.cache', 'design-system-samples');
const REMOTE = 'https://github.com/rtkelly-labs/design-system.git';
const PACKAGE = '@rtkelly-labs/design-system';
const PACKAGE_DIR = 'packages/design-system';

// Child output goes to stderr, so `--pin` can print its answer alone on stdout.
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', process.stderr, 'inherit'] });
const read = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
/** `read`, or undefined when the command fails (e.g. a ref that does not exist). */
const tryRead = (cmd, args, cwd) => {
  try {
    return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
};

/** `npm pack --json` in `cwd` (a package dir, or anywhere for a registry spec); returns the tarball's path. */
function pack(cwd, dest, spec = []) {
  mkdirSync(dest, { recursive: true });
  const parsed = JSON.parse(read('npm', ['pack', ...spec, '--json', '--pack-destination', dest], cwd));
  // npm 10 and 11 print an array; npm 12 prints an object keyed by package name.
  const result = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0];
  return { file: path.join(dest, result.filename), version: result.version };
}

/** Build the package as the publish workflow does, then pack it. */
function buildAndPack(checkout, dest) {
  // A commit from before pnpm 11 does not say what pnpm-workspace.yaml says now:
  // that a skipped install script and a day-old version are both fine.
  run('pnpm', ['install', '--frozen-lockfile', '--config.strict-dep-builds=false', '--config.minimum-release-age=0', '--filter', `${PACKAGE}...`], checkout);
  run('pnpm', ['--filter', PACKAGE, 'build'], checkout);
  return pack(path.join(checkout, PACKAGE_DIR), dest);
}

function fromNpm(spec) {
  const dest = path.join(CACHE, 'npm');
  const packed = pack(CACHE, dest, [`${PACKAGE}@${spec}`]);
  return { source: `npm:${spec}`, sha: null, dirty: false, ...packed };
}

/** The cached clone, fetched, and the commit `ref` names in it. */
function gitSha(ref) {
  const repo = path.join(CACHE, 'design-system');
  if (!existsSync(repo)) {
    mkdirSync(CACHE, { recursive: true });
    run('git', ['clone', '--filter=blob:none', '--no-checkout', REMOTE, repo], CACHE);
  }
  run('git', ['fetch', '--quiet', '--tags', 'origin'], repo);
  // A short branch name means the branch as fetched: the clone's own `main` is
  // never updated by a fetch, so `git:main` would otherwise stay on the commit
  // it had when the cache was made. Tags, SHAs and `origin/*` resolve as given.
  return { repo, sha: tryRead('git', ['rev-parse', '--verify', `refs/remotes/origin/${ref}^{commit}`], repo) ?? read('git', ['rev-parse', '--verify', `${ref}^{commit}`], repo) };
}

function fromGit(ref) {
  const { repo, sha } = gitSha(ref);
  const dest = path.join(CACHE, 'packed', sha.slice(0, 12));
  const stamp = path.join(dest, 'packed.json');
  if (existsSync(stamp)) return { source: `git:${ref}`, sha, dirty: false, ...JSON.parse(readFileSync(stamp, 'utf8')) };
  const checkout = path.join(CACHE, 'builds', sha.slice(0, 12));
  if (!existsSync(checkout)) {
    // A worktree whose folder was deleted by hand is still registered; forget it first.
    run('git', ['worktree', 'prune'], repo);
    run('git', ['worktree', 'add', '--detach', checkout, sha], repo);
  }
  const packed = buildAndPack(checkout, dest);
  writeFileSync(stamp, JSON.stringify(packed) + '\n');
  return { source: `git:${ref}`, sha, dirty: false, ...packed };
}

/**
 * A design-system checkout on disk, built and packed as it stands. Dirty means
 * the package's own folder has uncommitted edits; an edit to the samples beside
 * it is not a change to the package.
 */
function fromPath(dir, source) {
  const checkout = path.resolve(ROOT, dir);
  if (!existsSync(path.join(checkout, PACKAGE_DIR, 'package.json'))) {
    throw new Error(`design-system source ${source ?? `path:${dir}`}: ${checkout} has no ${PACKAGE_DIR}/package.json`);
  }
  // Keyed by checkout so two checkouts packing at once cannot overwrite each other's tarball.
  const dest = path.join(CACHE, 'path', createHash('sha256').update(checkout).digest('hex').slice(0, 12));
  const packed = buildAndPack(checkout, dest);
  const sha = read('git', ['rev-parse', 'HEAD'], checkout);
  const dirty = read('git', ['status', '--porcelain', '--untracked-files=no', '--', PACKAGE_DIR], checkout) !== '';
  return { source: source ?? `path:${checkout}`, sha, dirty, ...packed };
}

function parse(spec) {
  if (spec === 'local') return { kind: 'local', value: MONOREPO };
  const match = /^(npm|git|path):(.+)$/.exec(spec ?? '');
  if (!match) {
    throw new Error(`design-system source ${JSON.stringify(spec)}: expected local, npm:<version>, git:<ref> or path:<dir>`);
  }
  return { kind: match[1], value: match[2] };
}

function pin(spec) {
  const { kind, value } = parse(spec);
  if (kind === 'local') {
    throw new Error('design-system source local: not pinnable here; the harness pins a local variant by its samples commit');
  }
  if (kind === 'git') return `git:${gitSha(value).sha}`;
  if (kind === 'npm') {
    const versions = JSON.parse(read('npm', ['view', `${PACKAGE}@${value}`, 'version', '--json'], CACHE));
    return `npm:${Array.isArray(versions) ? versions.at(-1) : versions}`;
  }
  throw new Error(`design-system source ${spec}: a path cannot be pinned, it changes under a build`);
}

/** Every file in a tarball, by path, as a sha256 of its bytes. */
function contents(tarball) {
  // Under this repo's gitignored temp/, where its scratch files go (AGENTS.md).
  const scratch = path.join(ROOT, 'temp');
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(path.join(scratch, 'ds-parity-'));
  try {
    run('tar', ['-xzf', tarball, '-C', dir], dir);
    const walk = (at) =>
      readdirSync(at, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(at, e.name)) : [path.join(at, e.name)],
      );
    return new Map(
      walk(dir).map((file) => [path.relative(dir, file), createHash('sha256').update(readFileSync(file)).digest('hex')]),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function parity(version) {
  const registry = contents(fromNpm(version).file);
  const built = contents(fromGit(`v${version}`).file);
  const paths = [...new Set([...registry.keys(), ...built.keys()])].sort();
  const differences = paths.flatMap((p) => {
    if (!built.has(p)) return [`  only in the registry tarball: ${p}`];
    if (!registry.has(p)) return [`  only in the git build:        ${p}`];
    return registry.get(p) === built.get(p) ? [] : [`  different bytes:              ${p}`];
  });
  if (differences.length) {
    console.error(`parity: git:v${version} does not pack to npm:${version} (${differences.length} of ${paths.length} files):`);
    console.error(differences.join('\n'));
    return 1;
  }
  console.log(`parity: git:v${version} packs to npm:${version} exactly (${paths.length} files, identical bytes).`);
  return 0;
}

const manifest = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
if (args[0] === '--pin') {
  mkdirSync(CACHE, { recursive: true });
  // stdout carries only the answer; git and npm progress go to stderr.
  process.stdout.write(pin(args[1] ?? manifest.config?.designSystem) + '\n');
  process.exit(0);
}
if (args[0] === '--parity') {
  mkdirSync(CACHE, { recursive: true });
  const version = args[1] ?? JSON.parse(read('npm', ['view', PACKAGE, 'version', '--json'], CACHE));
  process.exit(parity(version));
}
const { kind, value } = parse(args[0] ?? manifest.config?.designSystem ?? 'local');
const installed =
  kind === 'npm' ? fromNpm(value) : kind === 'git' ? fromGit(value) : fromPath(value, kind === 'local' ? 'local' : undefined);

const temp = path.join(ROOT, 'temp');
mkdirSync(temp, { recursive: true });
copyFileSync(installed.file, path.join(temp, 'design-system.tgz'));
writeFileSync(
  path.join(temp, 'design-system.json'),
  JSON.stringify({ source: installed.source, version: installed.version, sha: installed.sha, dirty: installed.dirty }, null, 2) + '\n',
);

// The tarball is new on every build, so its entry in the lockfile cannot match and
// the install is not frozen. Only that entry is resolved again (./lockfile.ts).
const lockfile = path.join(ROOT, 'pnpm-lock.yaml');
writeFileSync(lockfile, withoutPackage(readFileSync(lockfile, 'utf8'), PACKAGE));
run('pnpm', ['install', '--no-frozen-lockfile'], ROOT);
console.log(`design-system: ${installed.source} -> ${installed.version}${installed.sha ? ` at ${installed.sha.slice(0, 12)}` : ''}`);
