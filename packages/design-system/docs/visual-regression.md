# Visual regression, without golden images

How this repo screenshots itself, what those screenshots are allowed to mean, and how to read them.

**No baseline image is committed** ([ADR 0009](./adr/0009-no-golden-images.md)). A visual change is
not checked against a picture someone approved; it is *shown*, on the pull request, as the
difference between the PR's merge base and its head, both rendered in the same pinned image: the head
in the PR's own job, the merge base by `main`'s run of that commit, or in the PR's job when there is none. Nothing is gated on that difference and nothing is ever re-baselined. Structure that has a
right answer is checked as text or as arithmetic instead. `AGENTS.md` rules 5, 7 and 8 are the
short version.

---

## What we run, and what each thing is for

| | PR evidence (`pr-evidence.yml`) | `pnpm test:visual` | `pnpm walkthrough` | `pnpm check:visual-coverage` |
|---|---|---|---|---|
| **Question** | what does this PR change visually? | do baseline-free visual claims hold? | what does it look like? | is anything unwatched? |
| **Asserts** | **nothing** — a before/after report | yes — renders compared within one run (application shapes), and each case's non-image claims | **nothing** | yes — component enrolment |
| **Scope** | the `CASES`, `MOBILE_CASES` and `INTERACTIONS` tables | the shape checks; the cases that assert bounds, layers, focus or paint order | every story × every level | every component in the index |
| **Gate** | none: a sticky PR comment with before/after/diff | part of the required `visual` job | artifact once a day on `main`, and on a PR labelled `walkthrough` | required check |

The tables in `tests/visual.spec.ts` are the **asserted stories**: the a11y suite, the edge
hierarchy and story selection all enrol from them, and PR evidence renders them. Their screenshots
are taken only under `DS_EVIDENCE=1` (`pnpm evidence:render`), which the evidence workflow sets; a
case that asserts something besides its picture — a mobile case's on-screen bounds and compositor
layers, a focus or an open listbox, the sticky header's paint order — runs that assertion in
`test:visual` as well.

Unit tests (`pnpm test`) are the other half of the split: logic with a right answer independent of
pixels — token resolution, slug generation, hook state, a page's outline — belongs in Vitest, where
a failure names the cause instead of showing you a picture of the symptom. Colour is gated by
arithmetic (`check:contrast`), never by pixels.

---

## The determinism contract

A pixel diff only means something if everything except your change is held
still. Each item below is load-bearing; if one drifts, the suite reports noise,
and a suite that reports noise gets ignored within a month. That is the normal
way visual testing dies — not by being switched off, but by being disbelieved.

**Pinned by the toolchain**

- **Playwright version pins the browser build.** `playwright@1.66.1` resolves to
  one Chromium revision. Renders are only comparable across runs that share it,
  which is why the version is exact in `package.json`: before and after must be
  drawn by the same browser.

  A PR that bumps Playwright cannot get a valid comparison. `main`'s stored renders
  came from the old image, so they are not used, and the merge base is
  rendered inside the *head's* pinned image, with the merge base's own lockfile,
  so its Playwright looks for a browser revision the image does not carry; when
  the revision changed, the base cannot launch and every case comes back
  *before unavailable* rather than changed. The next PR's evidence does not show
  the bump either, since the new browser draws both its sides. To see what a bump
  does to rendering, build Storybook once and run `pnpm evidence:render` on it
  twice, with each version's Playwright and the Chromium from its image, and
  compare the two folders. Land the bump on its own, with the image reference
  moved in the same commit.
- **One image.** Every job that renders — `visual`, the snapshot writer, the
  walkthrough — runs in `mcr.microsoft.com/playwright:v1.66.1-noble`, pinned by digest,
  at the Playwright version the lockfile pins. The fonts, the shared libraries
  and Chromium are the image's, so the environment moves only when that
  reference does, in a commit. It used to be `ubuntu-latest` plus a Chromium
  installed per run, which moved weekly with the runner image and with nothing
  in this repository to say so. `pnpm check:governance` holds every rendering
  job to the same reference, and the image's version to the lockfile's.
- **Linux only.** `tests/visual.spec.ts` opens with
  `test.skip(process.platform !== 'linux')`. macOS and Windows render text
  differently enough to fail every baseline, so local runs are skipped rather
  than misleading.
- **Fixed viewport and pixel density.** The `chromium` project uses
  `devices['Desktop Chrome']`: 1280×720 at `deviceScaleFactor: 1`. Nothing
  should set a viewport per test without a reason, because that reason then has
  to be re-established every time the baseline is questioned.

**Pinned by Playwright's defaults — verified, not assumed**

These come from the installed `playwright/types/test.d.ts`, so they are facts
about the version in the lockfile rather than blog-post folklore:

| Option | Default | Why it matters |
|---|---|---|
| `animations` | `"disabled"` | CSS animations and transitions are stopped and finished, so a transition mid-flight cannot be captured |
| `caret` | `"hide"` | a blinking text cursor would differ between otherwise identical runs |
| `scale` | `"css"` | one CSS pixel to one image pixel, independent of the display |

There is deliberately **no configuration for these** — writing a default back
into the config file makes it look like a decision and invites someone to
"tune" it. `threshold: 0.2` in `playwright.config.ts` is exactly that mistake
and is noted below.

**Pinned by this repo**

- **`document.fonts.ready` is awaited** in `tests/story-ready.ts` before any
  screenshot. Web fonts load asynchronously and change text metrics enough to
  reflow a page *after* first paint, so a screenshot taken before they settle is
  a different rendering of the same markup.
- **The render is verified before it is photographed.** Storybook always paints
  *something* — a "No Preview" panel or a red error overlay — so a screenshot
  taken after a fixed delay succeeds whether the story rendered or the entire
  preview bundle failed to load. Every baseline in this repo was once a
  screenshot of the "No Preview" panel, and the suite passed for as long as it
  kept being one. `story-ready.ts` asserts on Storybook's own
  `sb-show-main` / `sb-show-nopreview` / `sb-show-errordisplay` body classes.
- **Portals count as rendering.** The same guard accepts a portal mounted to
  `document.body` as well as content in `#storybook-root`. `Modal` portals so
  that `position: fixed` resolves against the viewport rather than the nearest
  transformed ancestor, which leaves its root legitimately empty; `Drawer`,
  `Toast` and `Tooltip` will all do the same.
- **Nothing on the mobile project is its own compositor layer.** The `mobile`
  project renders at a device pixel ratio of 2.625, and at any ratio of 1.5 or
  more Floating UI writes `will-change: transform` onto every positioner. The
  layer that creates is drawn on Chromium's schedule: on some runs it was drawn
  resampled at a sub-pixel offset, smearing the whole popup horizontally, and
  on others it was not. That was
  [#293](https://github.com/rtkelly-labs/design-system/issues/293): the mobile
  tooltip at the viewport edge failed by the same 215 pixels in two CI runs out
  of 69, then matched on retry, while the desktop rows of the same components,
  at 1x with no layer, never failed. `floatingSurface.ts` and `Select` force
  `will-change: auto`, and every mobile case asserts that no element on the page
  computes anything else, so a regression names the element rather than showing
  up as a diff that passes on retry.
- **Clean URLs must stay off.** `serve` rewrites `/iframe.html` to `/iframe` by
  default and **drops the query string**, so Storybook gets no story to select
  and renders its placeholder. Both Playwright configs therefore pass
  `--config ../serve.json` (path relative to the *served* directory), and
  `vercel.json` sets the same flag for the hosted build.
- **Nothing captured here depends on wall-clock time**, which is why the suite
  can run in parallel. It runs at **four workers** on CI, not one. That is a
  claim about determinism, so it was tested as one: baselines generated at one
  worker were re-checked against them seven times at two, four and six workers,
  and the committed CI baselines — generated on a GitHub runner at one worker —
  were re-checked on a different four-core Linux machine at four workers.
  Byte-identical every time, under `maxDiffPixels: 0`.

  The reason it holds is the three items above rather than luck.
  `animations: "disabled"` *finishes* transitions instead of waiting them out,
  `story-ready.ts` awaits `document.fonts.ready` and a verified render before
  anything is photographed, and the viewport is fixed. A worker competing for a
  core gets the same pixels, later. Contrast a fixed `waitForTimeout` as the only
  wait, which is precisely the thing that does break under load — and is how
  every baseline in this repo once became a screenshot of the "No Preview" panel.

  **If a diff ever appears that a re-run does not reproduce, suspect this
  first**: set `workers` back to `1` in `playwright.config.ts`, confirm the diff
  goes away, and record the story here. A real non-determinism found that way is
  worth more than the 24 seconds parallelism buys.

**Not yet pinned — known gaps**

- **Web fonts come from a third party.** `src/styles.css` `@import`s
  `fonts.googleapis.com`, and that `@import` survives into the built Storybook —
  it is present in both `iframe.html` and the compiled `iframe-*.css` — so the
  browser fetches it on **every screenshot**.

  They do load. This was an open question, because an earlier note reasoned from
  pixel agreement with a sandbox that cannot reach Google that CI probably could
  not either. Two pieces of evidence say otherwise: Playwright's own call log
  reports `waiting for fonts to load... fonts loaded`, and blocking the requests
  in the harness changed **nearly all 38 screenshots** where blocking a resource
  nobody was fetching would have changed none.

  So the baselines are not ambiguous — they record real webfont rendering. The
  hazard is narrower and worse: **a third party decides what our baselines look
  like.** Google can ship a new font binary with no commit here, and both
  consumer rendering and all 38 baselines move with nothing to explain why.

  **Fixed as of 0.3.0** by self-hosting via `@fontsource`, so the font binaries
  are in the lockfile and pinned by the same mechanism as every other
  dependency. Blocking the requests in the harness was tried first and rejected:
  it makes the baselines deterministic on a rendering **no user ever sees**.

  Google Fonts was not a stable base for a published package for reasons beyond
  determinism, and they are worth keeping written down: the Munich Regional Court
  held that transmitting visitor IPs to Google without consent breaches the GDPR
  precisely because self-hosting was available; cache partitioning ended the
  shared-cache performance argument years ago; and `@import` of a remote
  stylesheet is the slowest delivery available, serialising three round trips of
  render-blocking work before text can paint.
- **CI and local render in different environments.** Fixed in CI: every
  rendering job runs in the official image (`mcr.microsoft.com/playwright:v1.66.1-noble`,
  by digest). That is also what makes local re-recording possible in
  principle — the same image under `docker run` should produce the same pixels —
  but it has **not been verified** here, so evidence is rendered in CI, where
  both sides share one image.

---

## Tolerance

Two knobs, and they do different things. Confusing them is how a suite ends up
unable to see a real regression.

- **`threshold`** — how different one pixel may be before it counts as changed.
  Perceived colour distance in YIQ space, `0` strict to `1` lax. **Playwright's
  default is `0.2`.**
- **`maxDiffPixelRatio`** — how many changed pixels are tolerated, as a fraction
  of the image. **Playwright leaves this unset**, i.e. zero tolerance.

Current configuration:

```ts
expect: {
  toHaveScreenshot: {
    maxDiffPixels: 0,
  },
}
```

It used to be `maxDiffPixelRatio: 0.05` with `threshold: 0.2`, and both lines
were wrong in different ways.

`threshold: 0.2` **was the default**, written out. A default restated in config
reads as a tuned value, so the next person to see a flaky diff reaches for it.
It is gone; the default still applies.

`maxDiffPixelRatio: 0.05` was the real problem, and much looser than it looks:
5% of 1280×720 is **~46,000 pixels** — a region roughly 215×215 — free to differ
completely on every screenshot. An entire button could change colour, or a badge
vanish, and the required check would pass. On the `fullPage` rows, proportionally
more.

That number was never chosen for real components. It was set when all five
baselines were the same placeholder error page, so it was only ever exercised
against an image that could not change ([#32](https://github.com/rtkelly-labs/design-system/issues/32)).

### What `maxDiffPixels: 0` does not mean

It does not mean "no pixel may differ". It means no pixel may differ *by more
than `threshold`*, and `threshold` is still Playwright's default `0.2` — a
perceived YIQ distance, not an exact-match test. The two knobs compose, and the
looser one is the per-pixel one.

That gap is wide enough to hide a change across an entire screenshot, and it
did. `card-default.png` was recorded in #24, before the 0.2.0 ladder existed,
with a page background of pure `#000000`. Since #33 that surface has been
`--ds-surface-base`, which is `#0a0a1a` on `midnight`. So for every run since,
**921,600 of that baseline's pixels have been wrong** — and it passed, first
under the 5% ratio and then under `maxDiffPixels: 0`, because `#000000` versus
`#0a0a1a` is far below `0.2` in YIQ distance. Measured with pixelmatch's own
metric: 909,818 bytes differ, 1,435 clear the threshold.

Two things follow.

**Reading a diff count needs care.** A byte-level comparison of two baselines and
Playwright's reported number can differ by three orders of magnitude on the same
pair of images. When triaging, say which one you measured.

**A small colour change is a blind spot, and a measured one.** `maxDiffPixels: 0` reads as zero allowance and is not: `threshold` stays at Playwright's default `0.2`, so a pixel only counts as different once it moves that far in YIQ. `slate`'s `accent.tertiary` shifting from `#ec4899` to `#f955a4` scores **0.0023** and is invisible to every asserted case, including one whose baseline holds 36 pixels of the old value. A `#00ff00` probe scored 0.3784 and failed four. Tracked in #125.

**Uniform near-black and near-white shifts are the blind spot.** Exactly where a
four-rung dark-to-light ladder does most of its work. Anti-aliasing is what
`threshold` is for and is a real need, so the fix is not simply `threshold: 0` —
that would make every baseline brittle to sub-pixel text rendering. Candidates,
none yet measured:

- `threshold: 0` on a small set of flat-colour surface stories, kept separate
  from the text-heavy ones.
- A non-pixel assertion for surfaces — read the computed background of a story
  root and compare it to the level's token, which is exact and needs no image.

The second is probably right: it tests the property that actually matters rather
than tightening a number until text starts failing. Tracked as follow-up, not
done here.

**The policy**

1. **No allowance until a real run demands one.** Rendering is pinned to one
   browser build on one OS, so the honest expectation is an identical
   screenshot. `maxDiffPixels: 0` states that, and it holds: on the run that
   introduced it, **37 of 38 baselines matched byte-for-byte.** The one that did
   not was the tall `fullPage` blog post, off by 57 pixels — and *stable* at 57
   across all three attempts, so not noise but a genuinely drifted baseline that
   the old 5% tolerance had been hiding. It was re-recorded with `changed`. That
   is the gate paying for itself on its first run.
2. **An absolute count, never a ratio.** `maxDiffPixels` means the same thing on
   a 1280×720 shot and a five-screen `fullPage` one; a ratio silently grants the
   tall images a much larger budget, which is exactly backwards — the big
   compositions are where a small regression hides.
3. **Never widen the global tolerance to silence one story.** That trades every
   other assertion for the convenience of one. Reach instead for `mask` on the
   offending region, or fix the non-determinism.
4. **Tolerance is not where flake gets fixed.** If a screenshot is unstable, the
   render is unstable. Find it — an unpinned date, a random ordering, an
   animation the defaults did not catch, a font that sometimes loads.

If a genuine sub-pixel wobble does appear, raise `maxDiffPixels` to the smallest
number that covers it and say in the commit which story forced it. `threshold`
is the other lever and a blunter one; tighten or loosen it as its own change,
measured on its own.

---

## Operating it

### Adding a component

Coverage is enforced per **component**, not per story: every component in Storybook's index needs
at least one asserted story, or an `EXCLUDED` entry with a reason. The budget is `0`.

1. Write the story.
2. Add one row to `CASES` in `tests/visual.spec.ts` — one *representative* story. That enrols it in
   the a11y and edge suites and in PR evidence.
3. Push. The PR's evidence comment shows the new story as *new*: there is nothing to approve.

### Reading the evidence

Each changed case is a before/after/diff triad in the PR comment. A case with no "before" is not
necessarily a story the PR adds: renaming a case's `snapshot` also leaves one (the old name is simply
gone), and so does a merge base that failed to install, build or capture it. The comment marks a case
*new* only when the merge base's run had no such test, and lists the rest as *before unavailable*,
with the reason. The comment says what changed; whether that was meant is the reviewer's call, and the
change merges either way — the next PR's "before" is simply this one's "after".

If a story did not render at all, the run names it and the Storybook state it reached: the build is
stale, the id is wrong, or the story throws.

### Rendering locally

`DS_EVIDENCE=1` runs the screenshot cases, but with no committed baselines they only write images:
compare two runs yourself, or let the PR render both sides. A bare Linux machine is not the pinned
image, so its pixels are not CI's.

---

## Traps that have already cost time

- **Named Tailwind sizes ship a paired line-height.** `text-xs` is `0.8125rem`
  *and* a leading; the CSS class it replaced set font-size alone. `Badge` uses
  `text-[length:var(--ds-type-caption)]` precisely so it keeps inheriting the article's unitless
  `1.5`. When a migration shifts layout by a few pixels, look here first.
- **Fallback font chains change metrics.** Unifying the font stacks silently
  changed the *fallback*, reflowing a blog post by 60px in an environment where
  webfonts do not load. It was diagnosed by fingerprinting every element's
  computed metrics before and after; guessing twice got it wrong. That technique
  is the right tool for unexplained pixel drift.
- **`check:visual-coverage` reads a build artefact.** It only sees the last
  `pnpm build-storybook`. It warns when a story file is newer, but rebuild before
  trusting it.
- **An `issue_comment` workflow always runs the default branch's copy of
  itself.** So a change to a comment-command workflow (`/publish-dev`) does
  nothing on the PR that makes it.

---

## Anti-patterns

Worth naming, because each one is a locally reasonable decision that ends with
the suite being ignored.

- **Raising the global tolerance to quiet one story.** Mask the region or fix
  the render.
- **`fullPage` everywhere.** A tall screenshot fails for any reason anywhere in
  it, and localises nothing. Use it where the composition *is* the subject — a
  blog post, a landing page — and not otherwise.
- **A row per story instead of per component.** Multiplies review load without
  adding coverage, and review fatigue is what actually kills these suites.
- **Approving baselines without opening the images.** This converts a regression
  detector into a screenshot recorder that always passes, which is worse than
  having nothing, because it reports confidence.
- **Re-running until green.** If a story is genuinely non-deterministic, the
  retry is hiding a defect in the story.

---

## Tooling: where this sits, and what would justify moving

Playwright's built-in `toHaveScreenshot` with baselines committed to the repo.
The trade-offs are worth stating plainly, because the alternatives are mature and
the reason for staying is not "we already have this".

**What committing baselines buys.** The expectation lives in the repo, versioned
with the code that produces it, reviewable in the diff, and free. There is no
account, no external dependency in the critical path of a merge, and a
five-year-old commit can still be checked out and understood.

**What it costs.** Binary files in git history. Review happens in a commit diff
rather than a purpose-built UI. Only CI can produce a baseline. And no
cross-browser or cross-viewport coverage — one Chromium, one size.

**The alternatives**, all of which solve review UX and storage, and none of which
solve determinism for you:

| | Model | Notes |
|---|---|---|
| **Chromatic** | Storybook-native, cloud capture | Built by the Storybook team; per-story review, and TurboSnap only re-shoots stories affected by a change. The closest fit to a Storybook-first repo, and the most expensive way in |
| **Argos** | diffs screenshots your own tests capture | Open source, cheapest of the hosted three, and works with the Playwright suite that already exists rather than replacing it. The lowest-friction upgrade from here |
| **Percy** | uploads DOM, re-renders in their cloud | Strong cross-browser and cross-viewport story; re-rendering elsewhere means their environment, not yours, decides some pixels |
| **reg-suit** | self-hosted CLI + your own S3 | Keeps everything in your infrastructure, adds a bucket and a GitHub app to operate. The right answer if hosted review is wanted but a third party holding the images is not |

**Recommendation: stay on the built-in comparator for now, and spend the effort
on determinism instead.** None of the above would have caught any of the four
real problems this suite has actually had — placeholder baselines, clean URLs
eating the story id, a portalled component failing the render guard, and a
tolerance wide enough to hide a component. Those are all local to the harness,
and a hosted service would have reported the same wrong pixels more prettily.

Revisit when one of these becomes true:

- **Before/after evidence needs history or review beyond one PR comment.**
  That is what Diffra is for (ADR 0009).
- **More than one browser or viewport starts to matter.** Responsive behaviour is
  currently asserted nowhere, and the built-in approach makes each new axis
  another full set of committed PNGs.
- **The repository gets heavy with baseline churn.** Roughly 38 PNGs today, which
  is nothing; a per-story, per-level, per-viewport matrix would not be.

---

## Current state

Golden images were removed in ADR 0009: 229 baselines, the `/update-snapshots` workflows and the
re-baselining rules. Before/after evidence and the baseline-free shape checks replace them. Visual
comparison as a recorded dataset is expected to move to Diffra, which compares a PR with the commit
it branched from rather than with an approved picture.
