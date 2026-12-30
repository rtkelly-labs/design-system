/**
 * Turning a variant into a URL.
 *
 * - `url`: a server already running (normally `pnpm dev` in some worktree). Live
 *   edits show up on the next trial. Its port is whatever it is.
 * - `ref`: a commit of the design-system monorepo these samples live in, checked
 *   out once into the cache, its `apps/samples` built against the design-system
 *   source it names (by default `local`: the package at that same commit), and
 *   served statically on a port the harness assigns afresh, in a shuffled order,
 *   every time a session starts.
 *
 * Builds are cached by (commit, pinned design-system source) under
 * `~/.cache/design-system-samples/variants/`, outside every checkout: a nested
 * worktree would resolve the parent's `node_modules` and config. A commit from
 * before the samples moved into the monorepo has no `apps/samples` and is
 * refused with that reason.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { VariantSpec } from './experiment.ts';

export const CACHE = process.env.DS_SAMPLES_CACHE ?? path.join(homedir(), '.cache', 'design-system-samples');

const read = (cmd: string, args: string[], cwd: string) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
// A commit from before pnpm 11 does not say what pnpm-workspace.yaml says now: that a
// skipped install script and a day-old version are both fine, and a script installs nothing.
const PNPM = { PNPM_CONFIG_STRICT_DEP_BUILDS: 'false', PNPM_CONFIG_MINIMUM_RELEASE_AGE: '0', PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false' };
const run = (cmd: string, args: string[], cwd: string) => execFileSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...PNPM } });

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

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '_');

/** Where the samples app sits inside a monorepo checkout. */
export const SAMPLES_DIR = path.join('apps', 'samples');

export function prepare(spec: VariantSpec, repo: string, defaultDesignSystem: string): PreparedVariant {
  if (spec.url) return { spec };
  const ref = spec.ref!;
  const sha = read('git', ['rev-parse', '--verify', `${ref}^{commit}`], repo);
  const rawDs = spec.designSystem ?? defaultDesignSystem;
  const isPath = rawDs.startsWith('path:');
  // Pinned for git/npm so `git:origin/main` rebuilds when main moves. Local `path:`
  // checkouts may hold uncommitted edits, so they are resolved and rebuilt on demand.
  // `local` is the package at the variant's own commit, so the commit pins it.
  const ds = isPath
    ? `path:${path.resolve(repo, rawDs.slice('path:'.length))}`
    : rawDs === 'local'
      ? 'local'
      : read('node', ['scripts/design-system.mjs', '--pin', rawDs], repo);
  // The readable part is lossy (`path:/a/b` and `path:/a_b` both become `path_a_b`),
  // so a hash of the full commit and resolved source keeps two sources apart.
  const key = createHash('sha256').update(`${sha}\0${ds}`).digest('hex').slice(0, 12);
  const checkout = path.join(CACHE, 'variants', `${sha.slice(0, 12)}--${safe(ds).slice(0, 60)}--${key}`);
  const app = path.join(checkout, SAMPLES_DIR);
  const out = path.join(app, 'out');
  if (!isPath && existsSync(path.join(out, 'index.html'))) {
    console.log(`variant ${spec.id}: ${ref} (${sha.slice(0, 12)}) on design-system ${ds}, cached`);
    return { spec, dir: out };
  }
  console.log(`variant ${spec.id}: building ${ref} (${sha.slice(0, 12)}) on design-system ${ds}`);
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
  run('node', ['scripts/design-system.mjs', ds], app);
  run('pnpm', ['build'], app);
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
      dirty: read('git', ['status', '--porcelain', '--untracked-files=no', '--', '.', ':!pnpm-lock.yaml'], root) !== '',
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
