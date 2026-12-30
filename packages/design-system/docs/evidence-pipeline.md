# Evidence on a pull request

**Siblings:** [`ci.md`](./ci.md) (the screenshot walkthrough this extends) ·
[`visual-regression.md`](./visual-regression.md) (the gate, which is a different job) ·
`remotion-evaluation.md` (the groundwork, on `claude/design-system-remotion-videos-bcdy4i`)

**Built, and separate from the video below:** every CI run keeps what it produced,
per commit, for a comparison tool to read back — see
[Evidence per commit](#evidence-per-commit) at the end.

A pull request that changes what something looks like should carry a short video
showing the change working, **bespoke to that change**, on the PR itself.

Screenshots already exist: `pnpm walkthrough` captures every story on every level
and uploads a 400-shot report nobody opens. That answers *what does it look
like*. It does not answer *does it work*, which is the question a reviewer
actually has and the only one a moving picture can answer.

## What a piece of evidence is

Three parts, and all three are needed for it to explain rather than merely show:

1. **The real thing running** — a Playwright recording of the affected story
   being driven through its states in a real browser.
2. **Before and after** — the same script against the PR head and against its
   merge base, so the change is visible as a difference rather than asserted.
3. **Captions naming what is being demonstrated** — derived from the diff, not
   written by hand, so they cannot drift from what actually changed.

## Why Playwright captures and Remotion composes

Neither tool does the whole job, and the reason is in `remotion-evaluation.md`.

Remotion is the right compositor: the token layer is ready, `Slide` drops into
an `AbsoluteFill` unchanged, and **30 of 38 components are pure render
functions** — no state, no effects, no timers — so nothing in the library
disagrees with a frame clock.

But it is the wrong recorder, for the reason that evaluation found:

> CSS transitions … 19 declarations, all hover-intent — wall-clock, not
> frame-clock; they smear under seeking.

Evidence has to show the interaction as it happens, at wall-clock speed. So
Playwright records the truth and Remotion frames it: title card, captions,
before/after layout, and the type scale the evaluation notes a 1080p frame needs
and a 16px web page does not.

### Licence — settle before any of this ships

Remotion is source-available. Free for individuals and organisations of up to
three people; a Company Licence is mandatory at four or more, with headcount
**aggregated across all collaborating parties**. Evaluation is explicitly
permitted, so a prototype is fine.

For `rtkelly13/*` personal repos that is free use. The evaluation's caveat was
about Sentric product videos, which is a different context and a purchase
decision. **Nothing here should be used to render commercially without that
being settled.** If the answer ever changes, Piece 3 below is the only part that
has to be replaced — which is why the composition step is deliberately last and
deliberately separable.

## Bespoke, mechanically

"Bespoke to that change" means the script is derived, not written. Four inputs
already exist:

| Input | Where it comes from | What it decides |
|---|---|---|
| Changed component files | `git diff --name-only` against the merge base | which stories to record |
| Component → story map | Storybook's own build index, which `check:visual-coverage` already reads | the story IDs to drive |
| Moved baselines | the visual suite's diff output | which recordings matter most, ordered first |
| Changed tokens | a diff touching `src/theme/levels.ts` | record on **both** levels rather than one |

A PR touching `Button.tsx` and `levels.ts` therefore records the Button stories
on every level; one touching only `docs/` records nothing and says so.

## The four pieces

Deliberately separable, cheapest first. Each is useful alone.

### Piece 1 — capture with captions

`pnpm evidence <story-id>…` — a Playwright script that mounts a story, drives it
through a scripted sequence (hover, focus, click, level switch), and records
`webm`. Captions are injected into the page as a fixed overlay before each step,
so they are burnt into the recording and need no compositor.

Useful on its own: a captioned recording of one story, attachable by hand.
Blocked by nothing.

### Piece 2 — before and after

**Built as stills:** `.github/workflows/pr-evidence.yml` and
`scripts/pr-evidence.mjs`. No baseline is committed ([ADR 0009](./adr/0009-no-golden-images.md)),
so "before" is the set `main` drew at the PR's merge base (`snapshots-<shard>`, fetched by
`evidence.mjs before`), and the job renders only the head, in the same pinned image, with the
visual suite's screenshot cases (`DS_EVIDENCE=1`). A set is used only when every shard carries a
`run.json`, which `main` writes when all its cases rendered, naming the same image. Otherwise — a stacked
PR, a base not archived yet, an image bump — the job renders the merge base itself in a worktree. Every
mismatch is what the PR changes. A case with no "before" is a story it adds only if
the merge base's run never had its test: a renamed snapshot (whose old name simply
disappears) or a base install, build or capture that failed leaves the same gap, and
the comment lists those as *before unavailable*, with the reason. Images go to an orphan
`evidence/pr-<n>` branch and one sticky comment per PR is edited in place. Runs
when the PR is labelled `ready-to-merge` and on every push while the label stays:
`regression.yml` calls it and waits for the attempt to finish, pass or fail. That is
not a promise of pictures: if it failed or was cancelled, `regression` can still
pass, and its status then says so (`before/after pictures: failure`). Before that,
on a `/evidence` comment, and on dispatch with `pr: <n>` for branches that predate
it. It used to run on every push; two thirds of those renders were of commits
nobody had called ready. Stacked PRs compare against their lower branch.

The video version below is still the design for recordings of interaction.

Record the same script against the merge base. The cheap way is the worktree
convention this repo already has:

```bash
git worktree add temp/evidence-base "$(git merge-base HEAD origin/main)"
```

Two Storybook builds is the real cost, and it is why this is on demand rather
than on every PR. `estate tidy` cleans the worktree up afterwards, and refuses
if anything in it is dirty.

### Piece 3 — Remotion composition

Takes the two recordings plus the caption manifest and produces one MP4: title
card naming the PR, before and after side by side, captions as real typography
rather than burnt-in overlay, and the type scale sized for the frame. This is
the piece the licence question applies to, and the piece that can be dropped
without losing the rest.

Needs the `delayRender()` font handshake from the evaluation, or early frames
encode in the fallback face.

### Piece 4 — `/evidence` on the PR

A comment-triggered workflow, mirroring `update-snapshots-command.yml` and
`publish-dev-command.yml`, which already do exactly this shape of dispatch.
Renders, transcodes, and posts the result with `gh pr comment --attach`.

On demand rather than automatic because the walkthrough is already the longest
job in the repo, and a docs-only PR should not pay for a video nobody watches.
The cost is that it can be forgotten, so the convention has to carry it.

## Hard constraints

- **GitHub's player takes MP4 and MOV.** Playwright records `webm`, so an
  `ffmpeg` transcode is mandatory. Available on `ubuntu-latest`; needs `brew
  install ffmpeg` locally.
- **Video attachments get no alt text.** `gh --attach` states this: a video
  renders as a player. So the caption track is the only description a reader
  gets, which is another reason captions are burnt in at Piece 1 rather than
  left to the compositor.
- **50 files per `gh` invocation**, which is far above one video per PR.
- **Determinism is not required here.** This is the opposite of the visual gate:
  `test:visual` pins `maxDiffPixels: 0` on Linux precisely so a render change
  fails loudly. Evidence is for a human, so it runs anywhere and asserts
  nothing. Keeping the two apart is why this is a separate config, as
  `playwright.walkthrough.config.ts` already is for the same reason.

## What this is not

- **Not a gate.** Nothing here can fail a build. An attached video that shows
  the wrong thing is still a video, and no check can tell.
- **Not a replacement for the walkthrough.** That answers "what does everything
  look like now"; this answers "what does this change do".
- **Not narration.** Captions come from the diff. A voice track was considered
  and rejected for now: it adds a dependency and a register that would need
  tuning, and the caption text is the part that carries the meaning.

## Evidence per commit

Every kind of output CI produces is kept, per commit, under one naming rule, so a
comparison tool (Diffra, or anyone with `gh`) can list it and pull the history
back. None of it is a gate. Sizes in particular are **data, never a ceiling**:
#510 removed the bundle-size, import-cost and dependency-cost checks as
gates, and nothing here brings a threshold back.

### The parts

| Part | Workflow / job | What it holds | Deduplicated |
|---|---|---|---|
| `bytes` | `ci.yml` / `package` | `bytes.json`: raw, gzip and brotli of every stylesheet the `exports` map ships; path, raw and gzip of every file under `dist/` with totals by kind; each consumer import case (the `CASES` of `scripts/import-cases.mjs`) bundled with esbuild, and the minified bytes each package left in it; each runtime dependency standalone and marginal, and each `@scope/*` marginal — the method of the retired `analyse-dep-cost.mjs` | yes |
| `import-graph` | `ci.yml` / `package` | `import-graph.json`: what `pnpm check:import-graph --list` prints, as data — the packages each case reaches, any `export *` or side-effect-only import left in `dist/` | yes |
| `api` | `ci.yml` / `package` | `surface/dist/**/*.d.ts` verbatim, `surface/report.d.ts` (the API report: `dist/index.d.ts` normalised by `scripts/api-report.mjs`), and on a pull request `diff.json` + `diff.md`: exports added, removed and changed, and internal declarations changed, against the merge base's report (its own `api` part, `surface/report.d.ts` in `<sha>-api.tar.gz`; a base from before that is read from its committed `api/index.d.ts`). The hash covers `surface/` only. Not a gate: the type surface is data for Diffra ([`api-surface.md`](./api-surface.md)) | yes |
| `snapshots-<shard>` | `ci.yml` / `visual` | `tests/__snapshots__/` after that shard's run — every screenshot case, rendered on a push to `main` only, and `run.json`, the cases and image of a complete set. A pull request renders none and records the part `absent`, verdict-cache hit or not; its pictures are `visual` below, and the full set is its merge base's | yes |
| `telemetry-unit`, `telemetry-visual-<shard>` | `ci.yml` / `unit`, `visual` | Vitest and Playwright JSON reports (test results, a11y and edges included) and timings | no — timings |
| `playwright-report-<shard>` | `ci.yml` / `visual` | the HTML report, only when the shard failed | no |
| `manifest-ci` | `ci.yml` / `evidence` | the run's manifest | — |
| `reports`, `manifest-reports` | `reports.yml` | manifesto and compendium, HTML and PDF; hashed on the HTML and on which PDFs exist (a PDF's bytes carry a CreationDate) | yes |
| `walkthrough`, `walkthrough-index`, `manifest-walkthrough` | `storybook-walkthrough.yml` | the walkthrough report; its capture listing, which capture each story shows on each level, and the run's JSON | yes (captures) |
| `visual` | `pr-evidence.yml` (#495) | before/after captures for what a PR changes, and both runs' JSON | its own rule |

### Naming and retention

**Each part is one folder or one file, with a fixed layout.** Several `path:`
lines would root an artifact at their common ancestor — in a container that can
be `/`, which silently drops files — so a multi-file part is staged into one
folder first and that folder is uploaded:

| Artifact | Layout at its root |
|---|---|
| `evidence-bytes-<sha>` | `bytes.json` |
| `evidence-import-graph-<sha>` | `import-graph.json` |
| `evidence-api-<sha>` | `surface/dist/index.d.ts`, `surface/report.d.ts`, and on a PR `diff.json`, `diff.md` |
| `evidence-snapshots-<shard>-<sha>` | the contents of `tests/__snapshots__/` |
| `evidence-telemetry-<job>[-<shard>]-<sha>` | the contents of `telemetry/` |
| `evidence-playwright-report-<shard>-<sha>` | Playwright's HTML report |
| `evidence-reports-<sha>` | `manifesto.html`, `manifesto.pdf`, `compendium.html`, `compendium.pdf` |
| `evidence-walkthrough-<sha>` | Playwright's HTML report (`index.html`, `data/<sha1>.png`, …) |
| `evidence-walkthrough-index-<sha>` | `walkthrough-index.json`, and `run.json` when the run rendered |
| `evidence-manifest-<source>-<sha>` | `manifest.json` |

A part that must exist (the manifests, `bytes`, `import-graph`, `api`, the
walkthrough index, reports on success) uploads with `if-no-files-found: error`;
the step is `continue-on-error`, so a missing part reads as a red step, never a
red run.

- **`evidence-<part>-<sha>`**, where `<sha>` is the PR head on a pull request
  (`github.event.pull_request.head.sha`, not the merge commit GitHub tests) and
  `github.sha` on `main`, a tag, the merge queue or a dispatch. Each workflow sets
  it once as `EVIDENCE_SHA`.
- Uploaded on `success() || failure()` — the same as `!cancelled()`, written the
  way rule 9 asks — so a red run keeps what it got. Every evidence step is
  `continue-on-error`.
- `manifest-fragment-*` (one day) and `verdict-key-*` are plumbing, not evidence.
- A re-run uploads under the same names in its own run, so one sha can list two
  artifacts of a name. Take the newest. `mode` in a manifest is `smoke` on a pull
  request and `full` elsewhere. `regression.yml` writes no manifest.
- A pull request that leaves the browser suites to the merge queue runs one `visual`
  shard, so its manifest records shards 2 and 3 as `absent`.

### Two tiers: ephemeral and durable

| Tier | Runs | Where | Kept |
|---|---|---|---|
| **Ephemeral** | `pull_request`, `merge_group` | Actions artifacts only | 14 days — a superseded push's evidence has no lasting value |
| **Durable** | pushes to `main`, and the walkthrough's daily run there | release assets on the weekly prerelease `evidence-<ISO week>`; the same artifacts for 7 days, for the run page | for good |

Tags and dispatches upload artifacts (7 days) and store every part, but are not
published, and their manifests name no release asset: only `main` is the
history. `EVIDENCE_RETENTION` in each workflow is
the switch.

### Release assets

The walkthrough's run is daily, so most commits have no `manifest-walkthrough`: read the
nearest earlier commit that has one.

`evidence-archive.yml` runs after every `main` run of the three producing
workflows (`workflow_run`; the only job with `contents: write`) and publishes
what that run's manifest marks **stored** to the week's prerelease, creating it
if needed (`gh release create --prerelease --latest=false`, so the package's
`v*` releases and the "Latest" badge are untouched; `gh release upload --clobber`
for re-runs):

```
<sha>-bytes.json  <sha>-import-graph.json  <sha>-walkthrough-index.json
<sha>-api.tar.gz  <sha>-snapshots.tar.gz  <sha>-telemetry.tar.gz
<sha>-playwright-report.tar.gz  <sha>-reports.tar.gz  <sha>-walkthrough.tar.gz
<sha>-manifest-ci.json  <sha>-manifest-reports.json  <sha>-manifest-walkthrough.json
```

A JSON part is its own asset. Every other part is packed into its group's
tarball as a folder named for the part (`snapshots-1/`, `telemetry-unit/`,
`api/`), so the shards of one kind are one asset. The manifests go up last: a
manifest on a release means its parts are there, and a part that could not be
fetched is published as `missing`. Each manifest entry names its `release`,
`asset` and `member` (the folder inside the tarball, or null for a JSON asset).
There is one manifest per producing workflow, not one per commit, because the
three finish independently and a shared file would be a race.

**The asset limit.** GitHub allows 1000 assets per release. A commit adds at most
12 (every part stored, every shard failed), usually fewer — an unchanged part is
`same-as` and adds nothing. Monthly releases would not fit: 2026-09 had 161 main
commits. The busiest ISO week so far, 2026-W37, had 70: at most 840. `publish`
counts the release's assets before uploading and fails the archive job with an
error rather than cross the limit; if that ever fires, shorten the period in
`releaseTag()` (daily would do). The test in `evidence.test.mjs` pins the
per-commit count against that week.

Nothing keys on release events: `release-train.yml` and `publish-package.yml`
run on schedules, pushes and dispatches, and a release made with `GITHUB_TOKEN`
starts no workflow regardless. `reports.yml`'s `v*` asset upload is unchanged.

### Deduplication: content-addressed

Each part has a content hash: a JSON part's `contentHash` is sha256 over its
canonical `data` (never the run metadata, which changes every run); a directory's
is sha256 over its sorted `path<TAB>sha256` lines.

- **Every run compares each part with its base's manifest**, read from the base's
  weekly release: on a pull request the merge base (the compare API), in the
  queue `merge_group.base_sha`, on a push to `main` the previous main commit
  (`before`). The walkthrough's base is always the commit last captured on `main` (`--base-sha`). A part whose hash matches is **not uploaded**: the manifest records
  `status: same-as`, `sameAs: <main sha>`, and the `release`, `asset` and `member`
  to fetch instead. Anything else is stored. It fails open — no base, no manifest
  yet (the base's runs may still be going), or a different hash all mean store.
- **Tags and dispatches store every part.**
- **Never-deduplicated parts** (telemetry, failure reports, the walkthrough index)
  carry timings and are always stored; each is small. On `main` the suites are not run again
  when the merge queue passed the same commit ([`ci.md`](./ci.md)), so `ci.yml`'s telemetry is the
  queue run's: the manifest entry's `runId` names that run, and the archive fetches it from there.
- **The walkthrough is deduplicated by capture.** The HTML reporter names every
  capture by its own hash (`data/<sha1>.png`), so the listing is a content
  address. The identity also holds which capture each story shows on each level,
  read from the report's own data, so a renamed story is a different set even
  when no capture changed; pruning is still by capture alone. On `main` the daily walkthrough looks its cache up by `render-inputs.mjs`
  hash, so a day that changed nothing a story renders restores the last render
  set rather than capturing it again — and its listing then equals the last
  captured commit's, so it is `same-as`. A pull request whose listing equals its base's
  stores nothing; one that differs stores the report with only the captures its
  base lacks, marked `complementOf` with where the base's full set lives — and
  only when that set is durably stored; a base whose walkthrough is `missing` or
  was never published leaves the PR to store its whole report. `main` never
  prunes.

Measured on the artifacts of December 2026: the walkthrough is ~22 MB, the three
snapshot shards ~6 MB each, the reports ~2.5 MB, everything else under 0.5 MB.
With render-affecting merges at 7 of the 10 in the 30 days before, a full render
set per render-affecting main commit is roughly 300 MB a month of release assets,
and nothing for a merge that changes nothing visible. The repository is public,
and GitHub does not bill release-asset storage.

### Resolving `same-as`

A writer always copies its base's target rather than pointing at the base, so a
chain is **one hop**: `sameAs` names a main commit whose manifest says `stored`,
and the entry already carries that commit's `release` and `asset` — which may be
an earlier week's release than the one the pointing manifest is in. A reader can
fetch it directly, and should still check by following the chain to a `stored`
entry and refusing a cycle:

```bash
node scripts/evidence.mjs resolve --part bytes --sha <main sha>
node scripts/evidence.mjs resolve --part api --manifest manifest.json   # a PR's, from its run
```

Outside Actions it reads the repository from `--repo owner/name`, else from the
checkout's `origin` remote.

`resolve()` in `scripts/evidence.mjs` is the reference. To find a main commit's
manifest with only its sha, take the ISO week of its commit date
(`evidence-YYYY-Www`) and try the weeks either side (`loadManifest()` does). For
a `complementOf` walkthrough, unpack the complement's asset first and the PR's
artifact on top, replacing what is there: the captures are content hashes, so
none collides, and the one file both hold — `index.html` — must be the PR's.

### Reading the history back

```bash
# The weekly evidence releases (prereleases, never "Latest")
gh release list --repo rtkelly-labs/design-system --limit 100 | grep evidence-
# Every asset of one week, with sizes
gh api repos/rtkelly-labs/design-system/releases/tags/evidence-2026-W49 \
  --jq '.assets[] | [.name, .size] | @tsv'
# Everything one main commit published
gh release download evidence-2026-W49 --repo rtkelly-labs/design-system -p '<sha>-*'
# One part, unpacked
gh release download evidence-2026-W49 -p '<sha>-snapshots.tar.gz' && tar -xzf <sha>-snapshots.tar.gz snapshots-1/   # the manifest's `member`; an archive published before #513 holds ./snapshots-1/
# A series: dist gzip total per main commit this week
gh release download evidence-2026-W49 -p '*-bytes.json' -D bytes/
jq -r '[.meta.sha, .data.dist.totals.all.gzip] | @tsv' bytes/*.json

# The ephemeral tier: a pull request's artifacts (name filter is exact)
gh api "repos/rtkelly-labs/design-system/actions/artifacts?name=evidence-manifest-ci-<pr head sha>"
gh run download <run-id> -n evidence-manifest-ci-<pr head sha>
```

Locally, `pnpm evidence:bytes` and `pnpm evidence:api` print the same
measurements from a local `pnpm build`; `--out` writes the part.
