/**
 * Turning a variant into a URL.
 *
 * - `url`: a server already running (normally `pnpm dev` in some worktree). Live
 *   edits show up on the next trial. Its port is whatever it is.
 * - `ref`: a commit of this repo, checked out once into the cache, built against
 *   the design-system ref it names, and served statically on a port the harness
 *   assigns afresh, in a shuffled order, every time a session starts.
 *
 * Builds are cached by (samples commit, pinned design-system source) under
 * `~/.cache/design-system-samples/variants/`, outside every checkout: a nested
 * worktree would resolve the parent's `node_modules` and config.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { VariantSpec } from './experiment.ts';

export const CACHE = process.env.DS_SAMPLES_CACHE ?? path.join(homedir(), '.cache', 'design-system-samples');

const read = (cmd: string, args: string[], cwd: string) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
const run = (cmd: string, args: string[], cwd: string) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

/** What a variant reports about itself in `build-info.json` (written by `scripts/build-info.mjs`). */
export interface BuildInfo {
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

export function prepare(spec: VariantSpec, repo: string, defaultDesignSystem: string): PreparedVariant {
  if (spec.url) return { spec };
  const ref = spec.ref!;
  const sha = read('git', ['rev-parse', '--verify', `${ref}^{commit}`], repo);
  // Pinned, so `git:origin/main` builds again once main moves rather than
  // serving whatever main was the first time.
  const ds = read('node', ['scripts/design-system.mjs', '--pin', spec.designSystem ?? defaultDesignSystem], repo);
  const checkout = path.join(CACHE, 'variants', `${sha.slice(0, 12)}--${safe(ds)}`);
  const out = path.join(checkout, 'out');
  if (existsSync(path.join(out, 'index.html'))) {
    console.log(`variant ${spec.id}: ${ref} (${sha.slice(0, 12)}) on design-system ${ds}, cached`);
    return { spec, dir: out };
  }
  console.log(`variant ${spec.id}: building ${ref} (${sha.slice(0, 12)}) on design-system ${ds}`);
  mkdirSync(path.dirname(checkout), { recursive: true });
  if (!existsSync(checkout)) run('git', ['worktree', 'add', '--detach', checkout, sha], repo);
  run('node', ['scripts/design-system.mjs', ds], checkout);
  run('pnpm', ['build'], checkout);
  return { spec, dir: out };
}

/** A ref variant's build info, read from its `out/`. */
export function builtInfo(dir: string): BuildInfo {
  return JSON.parse(readFileSync(path.join(dir, 'build-info.json'), 'utf8')) as BuildInfo;
}

/** A url variant's build info, fetched each trial: a dev server may have been restarted on another commit. */
export async function fetchInfo(origin: string): Promise<BuildInfo | { error: string }> {
  try {
    const res = await fetch(new URL('/build-info.json', origin), { cache: 'no-store' });
    if (!res.ok) return { error: `build-info.json answered ${res.status}` };
    return (await res.json()) as BuildInfo;
  } catch (error) {
    return { error: (error as Error).message };
  }
}
