# CI shape and the screenshot walkthrough

**Parent:** [`AGENTS.md`](../AGENTS.md)

Which job runs what and why, and how to review what a change looks like.

---

## ⚙️ CI Shape

`ci.yml` runs **five jobs in parallel**, then a sixth that reports their
combined verdict. `visual` is itself three runners — a matrix of shards, each
taking a third of both browser suites — and `record` saves its verdict once all
three have passed. A seventh, `evidence`, writes the run's evidence manifest
after `unit`, `package` and `visual`; it can neither fail the run nor hold a
release train.

**Shards are cut by test count, so a test must not exist where it would only
skip.** Playwright slices the collected list in declaration order, chromium
first, and a runtime `test.skip` still counts. With the a11y suite's ~190
out-of-scope mobile scans skipping at runtime, three shards measured 94s, 62s and
15s of work. They are tagged instead — `@chromium-only`, `@mobile-only` — and each
project's `grepInvert` leaves the other's out at collection, which split the same
work 103 / 102 / 102 a11y and 44 / 44 / 43 visual tests. A new test that belongs
to one project takes its tag, not only a `test.skip`.

A reused verdict skips on **every** shard: each leg does its own lookup, so the
three `visual` jobs each finish in seconds, and `record` does not run.

**It runs on every pull request, whatever the base branch.** `pull_request` used
to carry `branches: [main]`, which filters on the PR's *base* — so a PR aimed at
another branch got no CI at all. Not a failure, not a pending check: nothing.
A stacked PR showed only the Vercel comment check and read as "no gates to run",
which is worse than a red one. `push` keeps its `main` filter, because that
trigger is the post-merge signal for the default branch specifically.

| Job | What it runs | Roughly | Ceiling |
| --- | --- | --- | --- |
| `gates` | `tokens:check`, `tokens:design:check`, `check:contrast`, `check:docs`, `check:skills`, `check:component-docs`, `check:story-docs`, `check:component-contract`, `check:slots`, `check:previews`, `check:licences`, `check:reference-material`, `check:lint-budget`, `check:css`, `check:tokens`, `ansi:check`, `check:fonts`, `check:deps`, `check:governance` | 55s | 10m |
| `queue` | nothing — on a push to `main`, asks whether the merge queue passed this commit (see *`main` does not repeat the queue*); skipped on every other event | 10s | 5m |
| `scope` | nothing — on a pull request, says which suites wait for the merge queue (see *Most suites wait for the queue*); skipped on every other event | 10s | 5m |
| `unit` | `typecheck`, `test:coverage` | 95s | 10m |
| `package` | `build`, `check:import-graph`, `test:types`, `check:doc-snippets` (reads the built `dist/index.d.ts`), the byte and API evidence, and the report generator | 85s | 10m |
| `visual` | `build-storybook`, `check:visual-coverage`, `check:docgen-props`, `check:story-conventions`, `test:visual`, `test:a11y`, `test:edges`, `test:backgrounds` | 430s | 25m |
| `record` | nothing — saves the verdict key once every `visual` shard passed; not in `verify`'s `needs` | 30s | 10m |
| `site` | builds this package, then the applied site in `apps/site` against its `dist/`: docgen, lint and the published colour scanner at zero, a typecheck and the static Next.js export | 90s | 15m |
| `samples` | calls `samples.yml`: packs this package, installs the tarball into `apps/samples`, then its lint, colour scanner at zero, typecheck, harness tests and static export | ~180s | 25m |
| `evidence` | nothing — writes the run's evidence manifest from what `unit`, `package` and `visual` uploaded; not in `verify`'s `needs` (see [`evidence-pipeline.md`](./evidence-pipeline.md#evidence-per-commit)) | 10s | 5m |
| `verify` | nothing — fails unless the six checks above succeeded, or `queue` or `scope` skipped them | 10s | 5m |

**Check names are lowercase, snake_case, and at most two words**, taken from the
shared lexicon in `shared-utilities` (`ci`, `build`, `test`, `lint`, `visual`,
`publish`, `format`, ...) — so the five jobs report as `lint`, `test`, `build`,
`visual` and `ci`. Names that describe their contents cannot also be stable contracts:
the required check used to be `Build, Typecheck, Storybook & Visual Regression`,
splitting the job silently made it `Build, Typecheck, Unit Tests, Storybook &
Visual Regression`, and the governance map went on requiring the old string.
`repo-governance check-names` now fails on a required check no job declares, and
warns on names that drift from the lexicon.

Only `visual` drives a browser, so only its ceiling has to allow for one — it
used to clear `install-playwright`'s two-attempt retry budget, and now runs in
the pinned image with nothing to install (rule 9). Splitting the job is what let
the other jobs drop to a ceiling sized to their own work, instead of every gate
waiting out a browser-shaped timeout.

**This table is checked.** It is a copy of the roster in `ci.yml`, and it had
drifted in two rows — `check:tokens` and `ansi:check` had been running in
`gates` for some time, the since-retired API-surface gate in `unit`, and none of the three appeared
here. `pnpm check:governance` now fails when a job runs a gate this table omits,
or claims one it does not run, and asks the same of rule 6 in
[`docs/workflow.md`](./workflow.md). It also asks the reverse question, which is
the more dangerous direction: `tokens:design:check` shipped a staleness gate for
the DTCG export and ran in **no workflow at all**, so a stale `tokens/*.json`
could reach npm with every check green. A gate in `package.json` now has to be
wired into a workflow or exempted in the script with a stated reason.

**Add a new gate to `gates`, `unit` or `package`, not to `visual`.** The visual
job is the critical path; the others have headroom, and putting a check behind a browser
install and a screenshot suite is what made this slow in the first place. It was
one job of nineteen serial steps, and nothing in it needed to be serial — so
`lint`, the fastest and most frequently-failing check in the repo, reported after
everything else had also run.

The one exception is a gate that needs the built Storybook in a browser, such as
`test:a11y`, `test:edges` and `test:backgrounds`. Moving it would mean building Storybook and installing a
browser a second time, which costs more than the step does. It goes in `visual`,
sharded with the rest.

**Where the time actually goes**, so the next person optimising this starts from
measurements rather than a guess:

- **`lint` lints only what changed.** `check:lint-budget` runs ESLint with
  `--cache --cache-strategy content` when `ESLINT_CACHE_DIR` is set, which only
  CI does. ESLint's cache notices a changed file or config, not a changed input
  the rules read — `tailwindcss/no-custom-classname` loads the stylesheets and
  `no-colour-literals` lives in `src/lib/tokenRules.ts` — so
  `scripts/eslint-cache.mjs` fingerprints those and empties the cache when they
  move. A pnpm store cache was measured and not added: the whole install is
  ~5s, the download ~3.6s of it, and restoring a ~380 MB store is no faster.
- **Measure first: `pnpm ci:history`.** It reads the job and step timings GitHub
  already keeps for every run and prints p50/p90 per job and step, queue time,
  runner minutes, the critical path and a per-step trend (`--workflow`,
  `--runs`, `--branch`, `--json`). The "Roughly" column above is its p50 over
  20 runs in September 2026. It had said `visual` took 60s when its median was
  over five minutes, because nothing read those timings.
- **The a11y suite's narrow viewport is scoped.** In the required check `mobile` scans
  only components with a narrow-viewport case in `visual.spec.ts` (124 scans, not
  504). `a11y-daily.yml` scans all of them once a day on `main`, so the claim that the rest agree
  with desktop is still checked, up to a day late. Those scans ran on every merge-queue commit until
  December 2026, four runner-minutes a merge, and found three problems in all. When the daily scan fails, its
  check is on `main`'s head, and the release train deploys nothing from that commit. Fix the component
  and add its row to `MOBILE_CASES`, which puts it in the required check. The evidence and the rule are in `scannedIn`, `tests/a11y.spec.ts`.
- **A daily run needs something new to look at.** `scripts/since-last-run.mjs` skips it when `main` has not
  moved since the workflow last passed, or has had no commit for a month. A failed run is tried again the next day, and after a quiet month it stays red without being tried.
- **`visual` reuses a verdict its inputs already earned.** Its first step hashes
  every tracked file that can reach the job's result (`scripts/render-inputs.mjs`,
  default-deny; `--list` prints what it leaves out) and, on a pull request,
  looks that hash up as a cache key. A hit skips everything after checkout, which is
  the whole ~5 minutes, on every shard; a pass of every shard records one. The merge queue never looks
  up, so it is the run where a wrong exclusion would show, and it records nothing, since no pull request can
  read a cache saved on a queue ref. `main` always records, so it is the source PRs hit. `record` saves from the same image `visual` looks up in,
  because a cache is matched on its compression as well as its key and the bare
  runner's can differ; `check:governance` holds the two equal. The key is inputs rather than `storybook-static/` because
  the build was not reproducible when this was written: the props extractor then reordered props
  between runs of one tree, moving 79 of 313 files.
  The path rules are the ones story selection judges a change by, and live in
  `render-inputs.mjs`: a PR that only edits another workflow, prose or the version
  keeps the verdict, where it used to re-run everything that selection had
  already said it could not reach. One difference is deliberate — the key counts
  every non-test file under `src/` and `.storybook/`, because the index gates read
  every story and component, not only the asserted closures.
  A reused run is visible: the job's summary opens with *Visual verdict reused*
  and names the key, and every step after the lookup reports skipped.
- **`main` does not repeat the queue.** The merge queue tests the squash commit and `main`
  fast-forwards to it, so the push run used to repeat every check on the same sha: about thirty
  runner-minutes a merge. `queue` looks for a `merge_group` run of that sha whose `ci` job succeeded.
  When there is one, `unit`, `site`, `samples` and the suites in `visual` are skipped, and `ci`
  accepts those skips and no others. The report generator's own checks in `package` are
  skipped the same way. What only `main` can do still runs: `gates` (its ESLint cache),
  `visual`'s Storybook build and evidence render, `record`, `package` and `evidence`. Pull requests
  can read a cache saved on `main` and not one saved on a queue ref. With no such run, or no
  answer, everything runs. `check:governance` holds this to its shape.
- **Most suites wait for the queue.** On a pull request `test:a11y`, `test:edges`, `test:backgrounds`,
  `site` and `samples` run only when it edits what they are about: the tokens, the stylesheets, the
  generated backgrounds, or those three specs, their helpers and the edge baseline for the browser suites;
  `apps/site` and `apps/samples` for the other two; `ci.yml` for all of them. A new row in
  `tests/visual.spec.ts` is not a reason, since every new component adds one. `scripts/ci-scope.mjs` has the
  rules. The merge queue runs every one of them on the commit that becomes `main`, so nothing merges without them.
  They were about ten of the fifteen runner-minutes of a run, and in the 30 days to 29 December 2026
  they failed 12 of 833 finished runs. Tried on the 11 pull requests those suites failed on since
  October, the rules run the suite early on 7 and leave 4 to the queue; over the last 150
  merges they leave the browser suites to it for 73%, the site for 75% and the samples for 63%.
  What stays on every push is what fails: lint, types, unit tests, the package and report
  builds, and the visual suite, on one runner instead of three. `check:governance` holds this to its shape.
  **When the queue drops a pull request**, the failure is in its `merge_group` run
  (`gh run list --event merge_group`), not on the pull request. Fix it, push, and it queues again.
  To run everything beforehand, dispatch the workflow on the branch: `gh workflow run ci.yml --ref <branch>`.
- **The walkthrough reuses a report the same way.** Same hash, keyed
  `walkthrough-report-*`: the daily run on `main`, or a pull request labelled `walkthrough`, whose inputs already
  rendered one, the report (~22 MB) is restored from cache instead of re-captured.
  On `main` that restored set is not uploaded again: the evidence manifest points
  at the main commit that rendered it.
- **Below the step, the `Telemetry` step.** `test` and `visual` end with
  `scripts/ci-telemetry.mjs tests`, which reads the JSON reports Vitest and
  Playwright write under `CI`. It puts the slowest tests, retries, worker
  utilisation and cache hits in the job summary, and uploads them as the
  `evidence-telemetry-<job>[-<shard>]-<sha>` evidence part. It is not a gate and cannot fail one.

**Every run keeps its evidence, and a gate never reads it.** `package` also writes
byte sizes, the import-graph census and the type surface; `visual` keeps its
snapshot directory; the `evidence` job writes a manifest naming every part. All
of it is `evidence-<part>-<sha>`: 14 days on a pull request, deduplicated against
the merge base; on `main`, published for good as assets of a weekly
`evidence-<ISO week>` prerelease by `evidence-archive.yml`. The parts, names and how to read the history back are in
[`evidence-pipeline.md`](./evidence-pipeline.md#evidence-per-commit).

- **The walkthrough is one of the longest jobs**, so a pull request runs it only when asked — one test
  per story, four captures each, and it grows by four screenshots per component.
- **Both Playwright suites are wait-bound, not CPU-bound.** They spend their time
  on page loads, `document.fonts.ready` and per-capture settle waits, so they
  scale past the core count. Worker counts in both configs are measured, with the
  tables in the config comments; the gated suite's is also a determinism claim
  and is evidenced in [`docs/visual-regression.md`](./visual-regression.md).
- **`.github/actions/setup`** is Node + pnpm + install, and nothing else. Use it
  rather than repeating the steps: a `pnpm install` that differs between the job
  that writes a baseline and the job that checks it is the one difference this
  repo can least afford. Browsers are **not** here: the jobs that drive one run
  in the pinned image, which carries them.
- **Browser jobs run in the pinned Playwright image** and install nothing.
  `install-playwright` used to fetch Chromium and `apt-get` its libraries on
  every run (~20s with a cached download), bounded and retried because both
  halves had hung or failed upstream. The image carries all of it; the cost
  moved to pulling ~900MB compressed at job start, so this is a determinism
  change first and a speed change only if the pull is quicker than the install
  was. The verdict and walkthrough keys name the image digest instead of the
  runner's `ImageOS`/`ImageVersion`, which moved weekly.
- **`ci.yml` supersedes in-flight PR runs** (`concurrency`), as the walkthrough
  already did. The group includes the event name so rule 8's manual
  `workflow_dispatch` re-run is never cancelled by a push or queued behind one.

**Per-story selection is a script, not a CI step.** `scripts/select-stories.mjs` says which
asserted stories a change can reach and why. It ran in shadow mode at the end of `visual`, skipping
nothing, to collect the evidence for letting it choose which stories a pull request scans. Most pull
requests now leave the long suites to the merge queue, which has to run every story whatever
selection says, so there is little left on a pull request for it to shorten, and it cost 14 seconds
on each shard. Its graph is the source imports — relative, dynamic, CSS `@import` and
`url()`, and self-imports through `exports`, type-only imports left out. Vite's bundle
graph (`--stats-json`) was unioned in until it was measured: over 137 stories it saw
no file the source graph misses, and a 100-PR replay selected identically without it,
so it and the 2.4 MB artifact it needed are gone. Files
outside the graph — the lockfile, `ci.yml`'s `visual` job, a snapshot, a `CASES` row,
`package.json`'s dependency fields — have rules in `story-selection.mjs`, and a path
no rule names reaches every story.

`pnpm stories:replay` runs the same code over the last 100 merged PRs: 34 reached no
asserted story, 35 reached all of them, and 31 reached a median of 6 (p90 28) —
**39% of today's story scans across all PRs**. It uses today's graph for old PRs, so
it is an estimate.
Three rules added after review — a `package.json` edit to a script the `visual` job
runs (read from `ci.yml`, followed through the scripts it calls), a workflow-level key
`visual` inherits, and default-deny inside `src/` for a file the graph does not hold
(the source graph now follows CSS `url()`, so the self-hosted font is reached
through `styles.css`) — left these figures unchanged: the three PRs that trip them
already reached every story for another reason.

**If the suites come back to pull requests**, restore the step: `select-stories.mjs shadow` still checks every
failing visual or a11y test against the selection, and one outside it is a **selection miss**.
Letting it decide needs at least 50 pull-request runs with a partial selection and zero misses, a test in
`story-selection.test.mjs` for every miss found, and a changed runner image selecting everything.
Even then the merge queue keeps running every story.

Not done, and the next lever if the story count doubles again: sharding the
walkthrough across runners with `--shard` and `merge-reports`. Worth roughly
another 30s, at the cost of a merge job and three times the runner minutes.

### The samples, a required part of `ci`

`ci.yml`'s `samples` job calls `samples.yml`, which builds `apps/samples` against this package packed
from the commit under test ([ADR 0013](./adr/0013-samples-live-in-the-monorepo.md)), on every merge-queue
commit, and on a pull request that edits `apps/samples`. It is in `verify`'s `needs`, so
it is part of the required `ci` check, which accepts a skip only when `scope` or `queue` asked for it.
The samples are documentation; a change anywhere in the package can break them, so they build on
every change before it merges. One job, `build`, in the pinned image: lint, the colour scanner at zero, a typecheck,
the harness tests and the static export fail it as any check would; the samples compendium after them
is evidence, printed only on a dispatch and uploaded as `evidence-samples-compendium-<sha>`, and fails nothing. A pull
request does not render it: `pr-evidence.yml`'s `samples` job compares these pages with the merge
base's instead, when the PR is labelled `ready-to-merge` or on `/evidence`
(`evidence-samples-review-<sha>`). `samples.yml` can also be dispatched on its
own with a design-system ref and a `compare` ref. `samples-parity.yml` checks weekly that the latest
release, built from git, packs byte for byte to the registry's tarball.

`samples-storybook.yml` builds the samples' Storybook and opens every story on both levels. It runs on a pull request that
edits the samples or either Storybook's set-up, on its own and outside `ci`, so it blocks nothing. It does not run on
`main`, where a red check would hold the release train.

### The printed reports

`reports.yml` prints the Design Manifesto and the Compendium and checks the pages. It is outside `ci`,
but a red run on `main` holds the release train, so it blocks a merge: `regression.yml` calls it once
the PR is labelled `ready-to-merge` and fails if it fails. Before that, a pull request runs it only if
it changes the report package or `DESIGN.md`, which the manifesto is printed from.

## 📸 Screenshot Walkthrough

`pnpm walkthrough` captures every Storybook story on **every level**
(derived from `THEME_LEVELS`, so a new rung widens the matrix automatically)
and publishes Playwright's own HTML report to
`walkthrough-report/`. CI attaches it as `evidence-walkthrough-<sha>`: once a day the full
render set of `main`'s newest commit (or a pointer to the last set, when nothing a story
renders changed), and on a pull request labelled `walkthrough` only the captures main's last set lacks — unpack that set (the manifest's
`complementOf`) first, then the PR's artifact into the same folder on top, so the
PR's `index.html` is the one you open. The [evidence manifest](./evidence-pipeline.md#evidence-per-commit) says which.

Download it, unzip, open `index.html` — it works straight from `file://`, no
server needed. `pnpm walkthrough:show` serves it locally.

**A pull request runs it only with the `walkthrough` label**: once when the label is
added, then on every push while it stays. It used to run on every push, about a tenth of all
pull-request runner time. The before/after comment (`pr-evidence.yml`) shows what a change
looks like; add the label when the change could reach every story, such as a token or a font.

It is **not** a gate. It asserts nothing about how things should look; it makes
what they *do* look like reviewable. Visual regression stays in `ci.yml`.

Its real value is breadth per level: it captures *every* story on every rung,
where the gated suite captures one representative per component.

The cross-level gap the gated suite used to have is closed —
`Foundations/Theme Ladder → AllLevels` renders every rung in one screenshot
and is now a `CASES` row, so a token change that reads fine on `slate` and is
unusable on `sketch` fails a required check rather than merely showing up in a
report nobody opened.

Two structural choices worth keeping:

- **One test per story, not per story-and-level.** The report lists tests, so a
  row is a component and opening it shows every level together — which is
  the comparison worth making. Splitting by level multiplies the rows and
  scatters the images that need comparing.
- **Each theme's capture is wrapped in a `test.step`.** Ungrouped, the
  navigation plumbing contributes ~21 rows to the step list and pushes the
  screenshots below the fold.

Note that `expect()`'s message argument becomes the *step title* in the report,
shown next to a green tick on success. `story-ready.ts` therefore raises its
guidance on catch instead — otherwise every passing run reads as a failure.

### Both suites verify the render first

`tests/story-ready.ts` asserts Storybook actually mounted the story before any
screenshot is taken, by checking the `sb-show-main` / `sb-show-errordisplay` /
`sb-show-nopreview` classes Storybook puts on `<body>`.

This is not optional defensiveness. Storybook always paints *something* — a
"No Preview" panel or a red error overlay — so a screenshot taken after a fixed
delay succeeds whether the story rendered or the entire preview bundle failed
to load. Every baseline in this repo was once a screenshot of the "No Preview"
panel, and the suite passed for as long as it kept being one.

### `serve.json` is load-bearing

`serve` rewrites `/iframe.html` to `/iframe` by default (`cleanUrls`), which
breaks Storybook's asset preloading and yields exactly that empty preview. Both
Playwright configs therefore start it as:

```
npx serve storybook-static -p 8103 --config ../serve.json
```

The path is relative to the **served directory**, not the repo root. Do not drop
the `--config` flag.

