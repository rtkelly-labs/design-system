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
`scripts/pr-evidence.mjs`. Against `main` it needs one Storybook build: it checks out the
PR head, swaps in the merge base's committed baselines (rendered in the pinned
image, and passing, or main could not have merged), and runs the visual suite
once. A stacked PR's base branch is rendered too, because its committed
baselines are only as current as its last `/update-snapshots`. Every mismatch is what the
PR changes, every missing baseline is a story it adds. Images go to an orphan
`evidence/pr-<n>` branch and one sticky comment per PR is edited in place. Runs
on every PR push, on a `/evidence` comment, and on dispatch with `pr: <n>` for
branches that predate it. Stacked PRs compare against their lower branch.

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
| `api` | `ci.yml` / `package` | `surface/dist/**/*.d.ts` verbatim, `surface/report.d.ts` (the API report `check:api` compares; the regenerated one when it failed), and on a pull request `diff.json` + `diff.md`: exports added, removed and changed, and internal declarations changed, against the merge base's committed report. The hash covers `surface/` only | yes |
| `snapshots-<shard>` | `ci.yml` / `visual` | `tests/__snapshots__/` after that shard's run | yes |
| `telemetry-unit`, `telemetry-visual-<shard>` | `ci.yml` / `unit`, `visual` | Vitest and Playwright JSON reports (test results, a11y and edges included) and timings | no — timings |
| `playwright-report-<shard>` | `ci.yml` / `visual` | the HTML report, only when the shard failed | no |
| `manifest-ci` | `ci.yml` / `evidence` | the run's manifest | — |
| `reports`, `manifest-reports` | `reports.yml` | manifesto and compendium, HTML and PDF; hashed on the HTML (the PDF carries a CreationDate) | yes |
| `walkthrough`, `walkthrough-index`, `manifest-walkthrough` | `storybook-walkthrough.yml` | the walkthrough report; its capture listing and the run's JSON | yes (captures) |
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
- **90 days**, every part. Uploaded on `success() || failure()` — the same as
  `!cancelled()`, written the way rule 9 asks — so a red run keeps what it got.
  Every evidence step is `continue-on-error`.
- `manifest-fragment-*` (one day) and `verdict-key-*` are plumbing, not evidence.
- A run of the full regression (`regression.yml` calls `ci.yml`) uploads under the
  same names in its own run, so one sha can list two artifacts of a name. Take the
  newest, or read `mode` (`smoke` or `full`) in each run's manifest.

### Deduplication: content-addressed, `main` is the spine

Each part has a content hash: a JSON part's `contentHash` is sha256 over its
canonical `data` (never the run metadata, which changes every run); a directory's
is sha256 over its sorted `path<TAB>sha256` lines.

- **`main`, tags and dispatches store every part in full.**
- **A pull request or merge-queue run looks up its merge base** (the compare API on
  a PR, `merge_group.base_sha` in the queue) and reads that commit's
  `manifest-<source>.json` from `evidence/data`. A part whose hash matches, and
  whose artifact still exists, is **not uploaded**: the run's manifest records
  `status: same-as`, `sameAs: <sha>` and the `artifact` to fetch instead. Anything
  else is stored. It fails open — no base, no manifest, a different hash or an
  expired artifact all mean store.
- **Only the manifest is always uploaded** (and the small always-parts above).
- **The walkthrough is deduplicated by capture.** The HTML reporter names every
  capture by its own hash (`data/<sha1>.png`), so the listing is a content
  address. On `main` the walkthrough looks its cache up by `render-inputs.mjs`
  hash too: a merge that changed nothing a story renders restores the last main
  render set, stores no copy, and records `sameAs` the main commit that rendered
  it (`walkthrough-report/evidence-source`). A pull request whose listing equals
  its base's stores nothing; one that differs stores the report with only the
  captures its base lacks, marked `complementOf: { sha: <base> }`.

Measured on the artifacts of December 2026: the walkthrough is ~22 MB, the three
snapshot shards ~6 MB each, the reports ~2.5 MB, everything else under 0.5 MB.
`main` merged 10 times in the 30 days before, 7 of them touching `src/`, so a full
render set per render-affecting main commit costs roughly 300 MB a month and
1 GB at 90-day steady state — and the repository is public, where artifact
storage is not billed. Rendering on every main push is therefore kept, with the
cache reuse above for the merges that change nothing visible.

### Resolving `same-as`

A writer always copies its base's target rather than pointing at the base, so a
chain is **one hop**: `sameAs` names a commit whose manifest says `stored`. A
reader should still follow it to a `stored` entry and refuse a cycle —
`node scripts/evidence.mjs resolve --part bytes --sha <main sha>` does (a PR's
manifest is not on the data branch: download it and pass `--manifest manifest.json`
instead of `--sha`), and `resolve()` in `scripts/evidence.mjs` is the reference.
A `complementOf` names the commit whose artifact actually holds the base's full
set — the base's own target when the base reused one. For a `complementOf`
walkthrough, unzip the complement's artifact first and the PR's on top: the
names are content hashes, so nothing collides.

### The `evidence/data` branch

Artifacts expire; this does not. After every `main` run of `ci.yml`,
`reports.yml` and `storybook-walkthrough.yml`, `evidence-archive.yml`
(`workflow_run`, the only job with `contents: write`) commits the small JSON parts
to the orphan branch `evidence/data`:

```
<sha>/manifest-ci.json  <sha>/manifest-reports.json  <sha>/manifest-walkthrough.json
<sha>/bytes.json  <sha>/import-graph.json  <sha>/walkthrough-index.json
```

No images, reports or declaration files — the manifests name their artifacts.
A push that loses a race re-fetches and re-applies (every writer touches only its
own paths), up to six times. There is no `concurrency` group, because GitHub
cancels all but one pending run in a group.

### Reading the history back

```bash
# Every artifact of one part, newest first (name filter is exact)
gh api "repos/rtkelly-labs/design-system/actions/artifacts?name=evidence-bytes-<sha>"
# All evidence artifacts, paged; filter by prefix client-side
gh api --paginate "repos/rtkelly-labs/design-system/actions/artifacts?per_page=100" \
  --jq '.artifacts[] | select(.name | startswith("evidence-")) | [.name, .size_in_bytes, .expired, .workflow_run.head_sha] | @tsv'
# One commit's evidence from a run
gh run download <run-id> -n evidence-manifest-ci-<sha>

# The permanent series, from the data branch
git fetch origin evidence/data
git ls-tree --name-only origin/evidence/data              # every recorded main commit
git show origin/evidence/data:<sha>/bytes.json | jq '.data.css'
gh api "repos/rtkelly-labs/design-system/contents/<sha>/manifest-ci.json?ref=evidence/data" \
  -H 'Accept: application/vnd.github.raw+json'
# Walk main's history and pull a series (dist gzip total per commit)
for sha in $(git rev-list --first-parent origin/main -n 50); do
  git show "origin/evidence/data:${sha}/bytes.json" 2>/dev/null \
    | jq -r --arg s "$sha" '[$s, .data.dist.totals.all.gzip] | @tsv'
done
```

Locally, `pnpm evidence:bytes` and `pnpm evidence:api` print the same
measurements from a local `pnpm build`; `--out` writes the part.
