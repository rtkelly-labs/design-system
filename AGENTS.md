# AGENTS.md

Whole product pages built on `@rtkelly-labs/design-system`, and a harness for judging variants of
them blind, side by side. Next.js App Router (static export) at the repo root; the harness is plain
Node (`node` runs its TypeScript directly). Package manager is **pnpm**, Node **>= 22.18**.

## Commands

```bash
pnpm ds                      # install the design-system from package.json config.designSystem (default git:origin/main)
pnpm ds npm:0.21.0           # ... or a published version, git:<ref>, or path:<design-system checkout>
pnpm dev                     # http://localhost:8131
pnpm build                   # static export to out/
pnpm start                   # serve out/ at http://localhost:8132
pnpm judge experiments/<id>.json   # blind session at http://localhost:8130
pnpm report experiments/<id>.json  # win rates, position bias, ranking
pnpm test                    # harness unit tests (node --test)
pnpm lint && pnpm typecheck && pnpm check:tokens
```

Run `pnpm ds` once after cloning, and again to move to another design-system source. Every source is
installed as a packed tarball (`temp/design-system.tgz`), exactly as npm consumers get the package.

## Rules that are not discoverable

1. **The package arrives as a tarball, never a link.** `scripts/design-system.mjs` packs the source
   with `npm pack` (or downloads the registry's own tarball for `npm:`) and `package.json` depends on
   `file:temp/design-system.tgz`. Do not change the dependency to `link:`, `workspace:` or a path:
   that skips the `files` allow-list and brings a second React.
2. **The lockfile's design-system entry moves.** Its integrity changes with the source, so
   `pnpm ds` installs without `--frozen-lockfile`. Commit the lockfile change with the source change.
3. **Samples are deterministic.** Fake data comes from `src/data/fixtures.ts` (fixed seed, fixed
   epoch, dates formatted by hand in UTC). No `Math.random`, `Date.now` or `toLocaleString` anywhere a
   render can reach: each is a hydration mismatch, and in a blind trial a difference between panes
   that is not the design. Randomness belongs to the harness (`harness/schedule.ts`).
4. **A sample is registered in two places, one file each.** Metadata in `src/samples/registry.ts`,
   the renderer in `src/samples/index.tsx`, keyed by the same slug. `local` samples live under
   `src/apps/<slug>/`; `package` samples render a composition the package exports and are changed in
   design-system, not here.
5. **Colour by role, budget zero.** `pnpm check:tokens` runs the package's own `scanTokenRules` over
   `src/`. No hex, no hue classes, no `dark:` for a level.
6. **The harness pins the level and hides the bar through the URL.** `?level=<level>` and `?embed=1`
   are read by the head script in `src/app/initScript.ts` before first paint. Keep both working:
   each pane is a different origin and cannot share `localStorage`.
7. **Verdicts stay local.** `results/*.jsonl` is gitignored: the repo is public and a verdict carries
   free-text reasons. Commit one only on purpose (`git add -f`).
8. **Ports 8130–8139 are this repo's** (rig `managed-projects.json`): 8130 judge, 8131 dev, 8132
   start, 8133–8138 ref variants. Do not start anything on a framework default.
9. **Build caches live outside the checkout**, in `~/.cache/design-system-samples` (or
   `DS_SAMPLES_CACHE`): a design-system clone, one worktree and tarball per commit, and one samples
   worktree per variant build. A worktree nested in this checkout would resolve this repo's
   `node_modules` and config. Delete the folder to reclaim the space; everything in it is rebuilt.

## Experiments

A manifest in `experiments/` names the question, the samples, levels and widths shown, optional
criteria, `repeats` per pair, a `controls` fraction (trials showing one variant on both sides) and two
to six variants. A variant is either:

- `ref` (+ optional `designSystem`: `npm:<version>` or `git:<ref>`): a commit of this repo, built
  once against that design-system and served statically on a port shuffled per session; or
- `url`: a server you already run, usually `pnpm dev` in a worktree; live, but its port is fixed, so
  it is less blind.

The manifest is read strictly: unknown keys and wrong types fail with the file, JSON path, expected
and found. `harness/experiment.ts` is the schema.

## Repository Conventions & Workflow Policy

1. **Squash Merge Only**: All pull requests are merged into `main` with **Squash and Merge**.
2. **Delete Branch on Merge**: Feature branches are deleted on merge.
3. **Linear History**: Rebase feature branches onto `main` before merging; no merge commits.
4. **Direct Push Protection**: Direct pushes to `main` are blocked; use a pull request.
5. **Local Temp & Worktree Directory**: Temporary files and scratch go in `/temp/` (gitignored); git
   worktrees go beside the repo in `../.worktrees/`, never inside the checkout.
6. **Local Task Notes**: Keep local task notes in the ignored `TODO.md`.
7. **Auto-Merge Enabled**: PRs may enable auto-merge (squash) once required checks pass.
8. **Pinned Action SHAs**: GitHub Actions workflows use 40-character commit SHAs, never tags.
9. **Script Language Policy**: Automation scripts are TypeScript or JavaScript run by Node. No
   `.sh`, `.ps1` or `.py`.
