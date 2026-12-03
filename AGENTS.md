# AGENTS.md

Whole product pages built on `@rtkelly-labs/design-system`, consumed exactly as npm users get it.
Next.js App Router (static export) at the repo root. Package manager is **pnpm**, Node **>= 22.18**.

## Commands

```bash
pnpm ds                      # install the design-system from package.json config.designSystem (default git:origin/main)
pnpm ds npm:0.21.0           # ... or a published version, git:<ref>, or path:<design-system checkout>
pnpm dev                     # http://localhost:8131
pnpm build                   # static export to out/
pnpm check:parity            # the latest release built from git packs to the registry's tarball, byte for byte
pnpm lint && pnpm typecheck && pnpm check:tokens
```

Run `pnpm ds` once after cloning, and again to move to another design-system source. Every source is
installed as a packed tarball (`temp/design-system.tgz`), exactly as npm consumers get the package.

## Rules that are not discoverable

1. **The package arrives as a tarball, never a link.** `scripts/design-system.mjs` packs the source
   with `npm pack` (or downloads the registry's own tarball for `npm:`) and `package.json` depends on
   the tarball it writes (a `file:` dependency). Do not change the dependency to `link:`, `workspace:` or a path:
   that skips the `files` allow-list and brings a second React. `pnpm check:parity` (and the
   Parity workflow) holds the git path to the npm path: same files, same bytes.
2. **The lockfile's design-system entry moves.** Its integrity changes with the source, so
   `pnpm ds` installs without `--frozen-lockfile`. Commit the lockfile change with the source change.
3. **Samples are deterministic.** Fake data comes from `src/data/fixtures.ts` (fixed seed, fixed
   epoch, dates formatted by hand in UTC). No `Math.random`, `Date.now` or `toLocaleString` anywhere a
   render can reach: each is a hydration mismatch and an unstable screenshot.
4. **A sample is registered in two places, one file each.** Metadata in `src/samples/registry.ts`,
   the renderer in `src/samples/index.tsx`, keyed by the same slug. `local` samples live under
   `src/apps/<slug>/`; `package` samples render a composition the package exports and are changed in
   design-system, not here.
5. **Colour by role, budget zero.** `pnpm check:tokens` runs the package's own `scanTokenRules` over
   `src/`. No hex, no hue classes, no `dark:` for a level.
6. **Ports 8130–8139 are this repo's** (rig `managed-projects.json`): 8131 is `pnpm dev`. Do not
   start anything on a framework default.
7. **Build caches live outside the checkout**, in `~/.cache/design-system-samples` (or
   `DS_SAMPLES_CACHE`): a design-system clone, and one worktree and tarball per commit. A worktree
   nested in this checkout would resolve this repo's `node_modules` and config. Delete the folder to
   reclaim the space; everything in it is rebuilt.

## 🛑 Repository Conventions & Workflow Policy

1. **Squash Merge Only**: All pull requests must be merged into `main` using **Squash and Merge** exclusively.
2. **Delete Branch on Merge**: Feature branches must be automatically deleted immediately upon merge into `main`.
3. **Linear History**: Maintain a strictly linear history. Rebase feature branches onto `main` before merging.
4. **Direct Push Protection**: Direct pushes to `main` are blocked; PR mechanism required (force push allowed).
5. **Local Temp & Worktree Directory**: All temporary files, databases, and worktrees go in `/temp/` (gitignored).
6. **Gitignored Local TODO File**: A root `TODO.md` file MUST exist for local task tracking and be gitignored.
7. **Auto-Merge Enabled**: PRs may enable auto-merge (squash) so they merge automatically once required checks pass.
8. **Pinned Action SHAs**: All GitHub Actions workflows MUST use 40-character commit SHAs instead of mutable tags.
9. **Script Language Policy**: Automation scripts in `scripts/` MUST use the repository's approved
   language stack (e.g., C# `.cs` for .NET, TypeScript/JavaScript for Node, Python `.py` for Python).
   Alien scripting runtimes (e.g., `.py` in C# repos, `.sh`/`.ps1` everywhere) are prohibited.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
