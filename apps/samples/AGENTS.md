# AGENTS.md — @rtkelly-labs/design-system-samples

Whole product pages built on `@rtkelly-labs/design-system`, and a harness for judging variants of
them blind, side by side, and for printing them as the samples compendium. Next.js App Router
(static export) in this folder; the harness is plain Node (`node` runs its TypeScript directly).
Package manager is **pnpm**, Node **>= 22.18**.

This app lives in the design-system monorepo at `apps/samples` (until December 2026 it was the
`design-system-samples` repository; its history is imported). It is **its own pnpm root, outside the
monorepo's workspace**: the root `pnpm install` does not install it, and it has its own
`pnpm-lock.yaml`. Why, and what that costs, is
[ADR 0013](../../packages/design-system/docs/adr/0013-samples-live-in-the-monorepo.md). Repository
conventions (squash merges, pinned actions, job ceilings, `/temp/`, `TODO.md`) are the monorepo's:
[`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md).

The package's component rules bind the package, not the samples. A sample is a consumer, and it
uses the standard library for a solved problem rather than hand-rolling one: `cmdk` for the
editor's search, `react-resizable-panels` for its side bar and panel, `@dnd-kit/*` for kanban,
`date-fns` and `react-day-picker` for the calendar (the owner's decision, December 2026,
#525–#527). So rule 4's ban on a second interaction library (`cmdk` is one) does not apply here.

## Commands

Run these in `apps/samples`. From the repository root, `pnpm samples:install`, `pnpm samples` and
`pnpm samples:compendium` run `ds`, `dev` and `compendium` here.

```bash
pnpm ds                      # pack packages/design-system from this checkout, install it (config.designSystem: local)
pnpm ds npm:0.21.0           # ... or a published version, git:<ref> (as pushed), or path:<another monorepo checkout>
pnpm dev                     # http://localhost:8131
pnpm build                   # static export to out/
pnpm start                   # serve out/ at http://localhost:8132
pnpm judge experiments/<id>.json   # blind session at http://localhost:8130
pnpm report experiments/<id>.json  # win rates, position bias, ranking
pnpm compendium                    # A4 summary + detail compendia + summary.json (compendium/; --edition summary|detail|both)
pnpm test                          # harness unit tests (node --test)
FC_NUM_RUNS=20000 node --test harness/desktop.property.test.ts   # the desktop's rules, over more made-up cases
pnpm cards                         # every design-choice card as PNGs in temp/cards/ (needs pnpm start running)
pnpm storybook                 # the samples as stories, http://localhost:8139
pnpm build-storybook && pnpm check:stories   # every sample has a story, and each draws on both levels
pnpm check:parity            # the latest release built from git packs to the registry's tarball, byte for byte
pnpm lint && pnpm typecheck && pnpm check:tokens
```

Run `pnpm ds` once in a new worktree (Orca's setup does), again after changing the package, and again
to move to another design-system source. Every source is installed as a packed tarball
(`temp/design-system.tgz`), exactly as npm consumers get the package. `local` includes uncommitted
edits to `packages/design-system`.

CI is `.github/workflows/samples.yml` (these checks, then the compendium as evidence),
`samples-storybook.yml` (`pnpm check:stories`, on its own and not required) and
`samples-parity.yml` (`pnpm check:parity`, weekly).

## Rules that are not discoverable

1. **The package arrives as a tarball, never a link.** `scripts/design-system.mjs` packs the source
   with `npm pack` (or downloads the registry's own tarball for `npm:`) and `package.json` depends on
   the tarball it writes (a `file:` dependency). Do not change the dependency to `link:`, `workspace:`
   or a path, and do not add this folder back to the root `pnpm-workspace.yaml`: that skips the
   `files` allow-list and brings a second React. `pnpm check:parity` (and `samples-parity.yml`)
   holds the git path to the npm path: same files, same bytes.
2. **The lockfile's design-system entry moves.** Its integrity changes with every package change, so
   `pnpm ds` (and CI) drop that entry (`scripts/lockfile.ts`) and install without `--frozen-lockfile`.
   Every other version stays as locked. Commit `pnpm-lock.yaml` when the samples'
   own dependencies change; a diff that only moves the design-system entry is noise, so leave it out
   of unrelated commits. The root lockfile never mentions the samples.
3. **Samples are deterministic.** Fake data comes from `src/data/fixtures.ts` (fixed seed, fixed
   epoch, dates formatted by hand in UTC). No `Math.random`, `Date.now` or `toLocaleString` anywhere a
   render can reach: each is a hydration mismatch, and in a blind trial a difference between panes
   that is not the design. Randomness belongs to the harness (`harness/schedule.ts`).
4. **A sample is registered in two places, one file each.** Metadata in `src/samples/registry.ts`,
   the renderer in `src/samples/index.tsx`, keyed by the same slug. Give it a story too (see Storybook below). `local` samples live under
   `src/apps/<slug>/`; `package` samples render a composition the package exports and are changed in
   `packages/design-system`, not here. Every sample has a `group`, which is how the menu and the front page sort it.
   A page goes in `work`, `operate` or `publish` by what someone goes there to do; `fronts` (first screens led by one picture)
   and `blog` (one site) are a single line each in the menu; `system` is the design system on its own, `cards` is `src/cards/`, and `proposals` is
   `src/proposals/`, empty unless an A/B comparison is open. Past about six in a group, make a section of the
   pages that belong together rather than a longer list, and past that give them a `part` each, as `fronts` has
   (`Shapes`, `Hills`, `Light`): the menu and the Storybook both read it.
5. **Colour by role, budget zero.** `pnpm check:tokens` runs the package's own `scanTokenRules` over
   `src/`. No hex, no hue classes, no `dark:` for a level. An open proposal may hold the colours
   under comparison in `src/proposals/candidates.ts`, applied as custom properties on an element
   that also carries `data-theme`, never as classes; the file goes when the proposal does.
6. **The harness pins the level, weight and embed mode through the URL.** `?level=<level>`,
   `?weight=<strong|quiet>` and `?embed=1` are read by the head script in `src/app/initScript.ts`
   before first paint. The site around a sample is the package's `AppShell` (`src/samples/SamplesShell.tsx`), and
   `embed` takes all of it away: the document, not the shell, must scroll there, or full-page captures are cut short. Keep all three working: each pane is a different origin and cannot share
   `localStorage`.
7. **Verdicts and compendium output stay local.** `results/*.jsonl` and `compendium/` are gitignored:
   the repository is public and verdicts carry free-text reasons, while compendium plates/PDFs are
   generated build artifacts (CI keeps them as the `evidence-samples-compendium-<sha>` artifact).
   Commit only the generator (`harness/compendium/`), its tests and docs.
8. **Ports 8130–8139 are this app's** (rig `managed-projects.json`): 8130 judge, 8131 dev, 8132
   start, 8133–8138 ref variants, 8139 the harness tests and Storybook. The rest of the monorepo is on 8100–8104. Do not start anything on
   a framework default.
9. **Build caches live outside the checkout**, in `~/.cache/design-system-samples` (or
   `DS_SAMPLES_CACHE`): a blobless clone of the monorepo for `git:` sources, one worktree and tarball
   per commit, and one monorepo worktree per variant build. A worktree nested in this checkout would
   resolve this checkout's `node_modules` and config. Delete the folder to reclaim the space;
   everything in it is rebuilt.
10. **Playwright is pinned to the root's version.** CI renders the compendium in the monorepo's
    pinned Playwright image, which carries one Chromium, and `check:governance` fails if
    `pnpm-lock.yaml` here pins another `playwright`. Bump it with the root's, never alone.
11. **Styling is Tailwind only.** Utilities on the markup: design-system roles where there is a role
    (`bg-surface-raised`, `text-content-muted`, `border-edge-strong`), arbitrary values where there
    is not. There is no `.css` file here: `src/app/layout.tsx`
    imports the package's `styles.css` directly, and the root `.ls-lint.yml` bans the rest. The harness's own pages
    are outside the Next build, so `harness/tailwind.ts` compiles them with the `compile` API of
    `tailwindcss` from the classes they ship: the judge's `/judge.css` is built in memory when
    `pnpm judge` starts, and the compendium inlines its compiled output into each HTML file so the
    PDF stays self-contained. Neither is written into the checkout. Values computed at runtime (a
    pane's scale, a plate's height, the alignment overlay `capture.ts` draws into pages under test,
    which have no Tailwind) stay inline `style`. `harness/no-css.test.ts` (in `pnpm test`) fails on
    any stylesheet file, `<style>` element, script-built stylesheet or CSS rule in a string.
    Its allowlist holds two entries, each with its reason: the compendium's `@page` box, which no
    utility expresses, and the `<style>` that carries its compiled output.

12. **Posts are MDX, rendered with the package's own map.** `src/mdx-components.tsx` hands `mdxComponents` over whole: do
    not wrap or replace an entry there, because what a post looks like here is what a consumer gets. Fix it in the
    package. `mdx/rehype-post.mjs` does the application's part at build time: heading ids and the exported `toc`, code
    colours (Shiki, into role properties that `BlogPost` sets) and ` ```ts title="…" `. A prop misspelt in an `.mdx` file
    is not a type error, so look at the page.

## Front pages

Ten pages are led by one large picture: `docs-home`, `three-sides`, `spiral`, `ridgeline`, `peaks`, `eclipse`, `horizon`,
`still-water`, `moonrise` and `lines`. `horizon` and `moonrise` use the ring in
`src/apps/blog/Horizon.tsx`, and `moonrise` is `still-water` with it and rougher water. What the pages share is in
`src/apps/front/`: the header, the three places and their accents, the title, a hero with its words on the left, and
a row above the picture for the pages that centre their title (`horizon`, `still-water` and `moonrise`).
Each takes a `title`, and `?title=<text>` in the address stands in for it, to try one. `src/apps/front/Title.tsx` sets it
as large as its box allows, in the statement face, from letter widths kept in `src/apps/front/statement.ts`. That face is
for the title and nothing else. Try a new layout with one short word, one long word, three words and an accent.
`peaks` is drawn from a `seed`, and also takes `sun` (0.7 to 1.35), `tallest` (`left`, `middle` or `right`) and `light`
(`left` or `right`). Each works in the address too, as `?seed=20261230&sun=1.2`. The seed walks at random towards what
`src/apps/peaks/appeal.ts` marks highly, and arranges the rest round what was asked for. Change a mark only after
looking at a sheet of pictures from many seeds: a high mark on a poor picture is a fault in the mark.

`landing-verdict` follows the same rules and is under Publish, because it sells a product and its title is a result: the
number and the picture both come from `src/apps/landing-verdict/pull-request.ts`, so it takes no `title`.

## Storybook

`.storybook/` shows the samples as stories, and the package's Storybook shows them in its sidebar under **Samples**. Both
are deployed together (`packages/design-system/docs/hosting.md`, "Composition").

- **A sample is one line in `src/stories/`**, in the file for its group, and a front page's file gives it a `title` to
  change. The export is the slug in PascalCase, and the name is the one in the menu. `src/stories/names.ts` says which id
  that has to come to, and `pnpm check:stories` says what is missing.
- **`desktop` is laid out three ways**, for a phone, a tablet and a desktop, and `src/apps/desktop/screen.ts` alone says which.
  Ask it rather than a breakpoint: a phone on its side is as wide as a tablet. The windows do not know which it is.
- **The windows of `desktop` are stories.** Its links and messages are as they are on the site, and `pageOf` gives each
  window the address of a story to load. Its keys are Storybook's too, so while it is shown Storybook is not told of
  any with Alt, and the desktop has first use of those pressed in the sidebar (`.storybook/keys.ts`).
- **A story is the page as `?embed=1` shows it.** The level comes from the toolbar, not the address, and a link from one
  sample to another opens its story, with the query and fragment it had (`.storybook/links.ts`).

## Tiers, cards and proposals

- **Tiers** (`src/tiers/`). `manifest.ts` defines the six tiers (tokens, atoms, molecules, organisms,
  templates, pages) by what each is allowed to know, and puts each of the package's components on
  one. The names are type-checked against the installed package, so a rename fails `pnpm typecheck`.
  `/atomic-ladder/` follows one API-key row up all six.
- **Cards** (`src/cards/`). One design choice per frame, drawn from the installed package at a fixed
  size (`formats.ts`: 16:9, 4:5, 1:1). `?format=<format>` pins the frame as `?level=` pins the Level.
  `pnpm cards [base-url]` captures every card on every Level in every format to `temp/cards/` at
  twice the frame size, from a served build (`pnpm build && pnpm start`). A card states its numbers
  from the package (`LEVELS`, `contrastRatio`), so it changes when the package does.
- **Proposals** (`src/proposals/`). Short-lived: a proposal exists only while an A/B comparison of
  it is open (see Experiments), drawn beside that experiment. Once decided it is deleted, alternatives
  and all, and the commit message records the question, the choices, the answer and the evidence.
  A sample never keeps a decided alternative, and never draws something a decision ruled out.

## Experiments

A manifest in `experiments/` names the question, the samples, levels and widths shown, optional
criteria, `repeats` per pair, a `controls` fraction (trials showing one variant on both sides) and two
to six variants. A variant is either:

- `ref` (+ optional `designSystem`: `local`, `npm:<version>` or `git:<ref>`): a commit of the
  monorepo, checked out once into the cache, its `apps/samples` built against that design-system
  (`local`, the default, is the package at the same commit) and served statically on a port shuffled
  per session. A commit from before the samples moved here has no `apps/samples` and is refused; or
- `url`: a server you already run, usually `pnpm dev` in a worktree; live, but its port is fixed, so
  it is less blind. A verdict records the build the pane was served from (`build`) and the checkout's
  commit and dirty state at verdict time (`tree`), since hot reload serves edits made after start.
  If the server restarted since the trial loaded, the verdict is refused and the trial reloads.

The manifest is read strictly: unknown keys and wrong types fail with the file, JSON path, expected
and found. `harness/experiment.ts` is the schema.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
