/**
 * Turning a variant into a URL.
 *
 * - `url`: a server already running (normally `pnpm dev` in some worktree). Live
 *   edits show up on the next trial. Its port is whatever it is.
 * - `ref`: a commit of the design-system monorepo these samples live in, checked
 *   out once into the cache, its `apps/samples` built on the package at that same
 *   commit (`local`) or at another one (`git:<ref>`), and served statically on a port the harness assigns afresh, in a shuffled order,
 *   every time a session starts.
 *
 * Builds are cached by (commit, the package's commit) under
 * `~/.cache/design-system-samples/variants/`, outside every checkout: a nested
 * worktree would resolve the parent's `node_modules` and config. A commit from
 * before the samples moved into the monorepo has no `apps/samples` and is
 * refused with that reason.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { VariantSpec } from './experiment.ts';

export const CACHE = process.env.DS_SAMPLES_CACHE ?? path.join(homedir(), '.cache', 'design-system-samples');

const read = (cmd: string, args: string[], cwd: string) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
// A commit from before pnpm 11 does not say what pnpm-workspace.yaml says now: that a
// skipped install script and a day-old version are both fine, and a script installs nothing.
const PNPM = { PNPM_CONFIG_STRICT_DEP_BUILDS: 'false', PNPM_CONFIG_MINIMUM_RELEASE_AGE: '0', PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false' };
const run = (cmd: string, args: string[], cwd: string, env: Record<string, string> = {}) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...PNPM, ...env } });

/** What a variant reports about itself in `build-info.json` (written by `scripts/build-info.mjs`). */
export interface BuildInfo {
  /** New on every `pnpm dev` start and every build. */
  id: string;
  root: string;
  sha: string;
  dirty: boolean;
  designSystem: { version: string; source: string | null; sha: string | null; dirty: boolean };
}

export interface PreparedVariant {
  spec: VariantSpec;
  /** A ref variant's `out/`; undefined for a url variant. */
  dir?: string;
}

/** Where the samples app sits inside a monorepo checkout. */
export const SAMPLES_DIR = path.join('apps', 'samples');
const PACKAGE_DIR = 'packages/design-system';

/** Read a workspace package name from its checked-out manifest so pre-rename revisions match too. */
const readPackageName = (dir: string) =>
  (JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')) as { name: string }).name;

/** The package a variant's samples are built on: the one beside them, or another commit's. */
type PackageSource = { kind: 'local' } | { kind: 'git'; sha: string };

const commit = (ref: string, repo: string) => read('git', ['rev-parse', '--verify', `${ref}^{commit}`], repo);

/** `git:main` is the branch as fetched, not a local `main` that may be old. Tags, SHAs and `origin/*` resolve as given. */
function pinPackage(source: string, repo: string): PackageSource {
  if (source === 'local') return { kind: 'local' };
  const ref = source.slice('git:'.length);
  try {
    return { kind: 'git', sha: execFileSync('git', ['rev-parse', '--verify', `refs/remotes/origin/${ref}^{commit}`], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() };
  } catch {
    return { kind: 'git', sha: commit(ref, repo) };
  }
}

/** Installs what a checkout's samples need, and builds the packages they are on. */
function installPackage(checkout: string, app: string, source: PackageSource) {
  const legacy = path.join(app, 'scripts', 'design-system.mjs');
  if (existsSync(legacy)) {
    // From before ADR 0023: these samples are outside the workspace, and install a tarball with a script of their own.
    run('node', [legacy, source.kind === 'git' ? `git:${source.sha}` : 'local'], app);
    return;
  }
  if (source.kind === 'git') {
    // The whole folder becomes that commit's: files it does not have must go too.
    run('git', ['restore', `--source=${source.sha}`, '--staged', '--worktree', '--', PACKAGE_DIR], checkout);
    // Align the restored package's name with what the checked-out samples depend on so swaps work across scope renames.
    const appPkg = JSON.parse(readFileSync(path.join(app, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    const expectedDep = Object.keys(appPkg.dependencies ?? {}).find((name) => name.endsWith('/design-system'));
    const pkgPath = path.join(checkout, PACKAGE_DIR, 'package.json');
    const restoredPkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { name?: string };
    if (expectedDep && restoredPkg.name !== expectedDep) {
      restoredPkg.name = expectedDep;
      writeFileSync(pkgPath, `${JSON.stringify(restoredPkg, null, 2)}\n`);
    }
  }
  // Read package names from the checked-out manifests so comparisons against pre-rename commits still match.
  const samples = readPackageName(app);
  // Another commit's package may ask for versions this lockfile does not have.
  run('pnpm', ['install', source.kind === 'git' ? '--no-frozen-lockfile' : '--frozen-lockfile', '--filter', `${samples}...`], checkout);
  // Every package the samples depend on, in order, and not the samples.
  run('pnpm', ['--filter', `${samples}^...`, 'build'], checkout);
}

export function prepare(spec: VariantSpec, repo: string): PreparedVariant {
  if (spec.url) return { spec };
  const ref = spec.ref!;
  const sha = commit(ref, repo);
  const source = pinPackage(spec.designSystem ?? 'local', repo);
  const on = source.kind === 'git' ? `git:${source.sha.slice(0, 12)}` : 'its own package';
  const checkout = path.join(CACHE, 'variants', `${sha.slice(0, 12)}--${source.kind === 'git' ? source.sha.slice(0, 12) : 'local'}`);
  const app = path.join(checkout, SAMPLES_DIR);
  const out = path.join(app, 'out');
  if (existsSync(path.join(out, 'index.html'))) {
    console.log(`variant ${spec.id}: ${ref} (${sha.slice(0, 12)}) on ${on}, cached`);
    return { spec, dir: out };
  }
  console.log(`variant ${spec.id}: building ${ref} (${sha.slice(0, 12)}) on ${on}`);
  mkdirSync(path.dirname(checkout), { recursive: true });
  if (!existsSync(checkout)) {
    // A worktree whose folder was deleted with the cache is still registered; forget it first.
    run('git', ['worktree', 'prune'], repo);
    run('git', ['worktree', 'add', '--detach', checkout, sha], repo);
  }
  if (!existsSync(path.join(app, 'package.json'))) {
    throw new Error(
      `variant ${spec.id}: ${ref} (${sha.slice(0, 12)}) has no ${SAMPLES_DIR}/. It predates the samples' move into ` +
        'the design-system monorepo (ADR 0013), whose history keeps the old layout at the repository root; ' +
        'name a later commit.',
    );
  }
  installPackage(checkout, app, source);
  // Read by `scripts/build-info.mjs`: git alone would call the swapped package an uncommitted edit.
  run('pnpm', ['build'], app, source.kind === 'git' ? { SAMPLES_PACKAGE_SHA: source.sha } : {});
  return { spec, dir: out };
}

/** A ref variant's build info, read from its `out/`. */
export function builtInfo(dir: string): BuildInfo {
  return JSON.parse(readFileSync(path.join(dir, 'build-info.json'), 'utf8')) as BuildInfo;
}

/** How long a live server gets to answer for `build-info.json`, headers and body together. */
const INFO_DEADLINE_MS = 3000;

/** A url variant's build info, fetched each trial: a dev server may have been restarted on another commit. */
export async function fetchInfo(origin: string): Promise<BuildInfo | { error: string }> {
  try {
    // The signal also bounds reading the body: a server that sends headers and
    // never finishes cannot hold a verdict open.
    const res = await fetch(new URL('/build-info.json', origin), { cache: 'no-store', signal: AbortSignal.timeout(INFO_DEADLINE_MS) });
    if (!res.ok) return { error: `build-info.json answered ${res.status}` };
    return (await res.json()) as BuildInfo;
  } catch (error) {
    return { error: (error as Error).message };
  }
}

/**
 * The served tree as it is now: `build-info.json` is written when `pnpm dev`
 * starts, but hot reload serves every later edit, so its `dirty` goes stale.
 * Read from the checkout itself (the harness runs on the same machine).
 */
export function treeState(root: string): { sha: string; dirty: boolean } | { error: string } {
  try {
    return {
      sha: read('git', ['rev-parse', 'HEAD'], root),
      dirty: read('git', ['status', '--porcelain', '--untracked-files=no', '--', '.'], root) !== '',
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
