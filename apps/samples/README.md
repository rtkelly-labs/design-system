# Samples — `apps/samples`

Whole product pages built on [`@rtkelly-labs/design-system`](../../packages/design-system),
and a harness for judging variants of them **blind, side by side**, while they run. Part of the
design-system monorepo, but its own pnpm root: it installs the package as a packed tarball, the way
an npm consumer gets it ([ADR 0013](../../packages/design-system/docs/adr/0013-samples-live-in-the-monorepo.md)).

| Sample | Source |
|---|---|
| Kanban board, Inbox, Settings, Configuration, Calendar, IDE, Desktop, Blog, Generated backgrounds | this app (`src/apps/`) |
| SaaS landing page, Observability console, Review report, Pull request review | compositions the package exports |

## Quick start

```bash
pnpm ds    # in apps/samples: pack packages/design-system from this checkout, then install everything
pnpm dev   # http://localhost:8131
```

From the repository root, `pnpm samples:install` and `pnpm samples` do the same. `pnpm ds npm:0.21.0`,
`pnpm ds git:<ref>` and `pnpm ds path:<another monorepo checkout>` switch the source; `pnpm ds` alone
(`local`) switches back. Each one is packed into the same tarball npm would serve, so what the
samples see is what any consumer of the package gets.

## The sandbox

`/sandbox/` draws the components in combinations nobody wrote down: toolbars, forms, tables and whole
pages, each from a number, so a link to one is the same drawing for whoever opens it. Hold a value to
keep it in every drawing after, see one in a window of a phone's width, and copy its code. By default
it keeps the package's rules (one primary action, and the row sets the size of its controls); without
them, every prop is drawn on its own. What can be chosen is read from the package's types: run
`node scripts/sandbox-props.mjs` when `pnpm test` says it has moved.

```bash
pnpm build && pnpm sandbox:sweep     # 100 of each pattern at three widths: what spills, and what does not line up
```

## Blind trials

```bash
pnpm judge experiments/example.json   # http://localhost:8130
pnpm report experiments/example.json
```

Each trial shows two variants at the same width and theme level, sides drawn at random. You choose,
optionally mark criteria and say why, and only then see which was which. Control trials put one
variant on both sides: a preference there is for a position, not a design. The report gives win rates
with 95% Wilson intervals, head-to-head results, position bias and, for more than two variants, a
Bradley–Terry ranking.

A variant is a commit of the monorepo (its samples built against the package at that commit, or
another design-system release or ref), built and served statically, or the URL of a dev server you
already run. See [AGENTS.md](AGENTS.md#experiments).

**How blind it is.** The harness keeps the mapping server-side and shuffles ports per session, and both
panes appear together. Devtools still show the URLs, and you may recognise your own variant: blinding is
strongest when the differences are subtle, when someone (or something) else made the variants, and
with several trials per pair.

## The desktop's apps

A window of `/desktop/` is an iframe, and the two talk by messages alone, so an app can be a page of
any site. `src/samples/bridge.ts` is the whole of it and imports nothing: copy it into the app, and call
`joinDesktop` with the origins of the desktops it may join. Then add the app to `src/apps/desktop/data.ts`
with its `href`. The app can say what it has opened, send a notification, follow a link into another window and
say that it takes files or that text was copied; the desktop sends it the theme, the thing to show, the files, and its own keys, which the app sends back when they are pressed. Each side drops a message from any other
page or origin. The app's server has to allow being framed by the desktop (`frame-ancestors`).

## Samples Compendium (A4 HTML, PDF & JSON)

```bash
pnpm compendium                                            # summary + detail editions -> compendium/{summary.*,detail.*}
pnpm compendium --edition summary                          # compact summary HTML + PDF + summary.json only
pnpm compendium --edition detail                           # full-resolution detail HTML + PDF only
pnpm compendium --variant git:origin/main --variant npm:0.21.0   # side-by-side comparison plate by plate
pnpm compendium --variant a=git:origin/main --variant b=local
pnpm compendium --samples kanban,inbox --widths phone --weights strong,quiet
pnpm compendium --workers 4                                # four pages at once; one by default, CI uses four
```

`pnpm compendium` builds the static export (or reuses cached variant builds via `harness/variants.ts`),
captures once with a single Chromium instance across every reachable application path in
`harness/compendium/paths.ts`, every theme level (`?level=`), and two viewport widths (`desktop`
1280×800 and `phone` 390×844), and emits two gitignored editions under `compendium/`:

- **Summary** (`summary.html`, `summary.pdf`, `summary.json`): one compact A4 page per sample
  (default path only, Sketch and Slate side by side at desktop width, plus a phone row when it
  fits the page) using compact 1x JPEG plates for a small PDF, paired with `summary.json` for agents
  (sample, path, level, width, design-system source/commit, image path, DOM visual-weight facts:
  strong elements, framed elements, offset-shadow elements, uppercase labels; and horizontal row
  alignment metrics with worst rows and selectors).
- **Detail** (`detail.html`, `detail.pdf`): full-resolution 2x PNG plates for every path × level ×
  width, outlining misaligned horizontal control rows (height or vertical-centre spread > 1px)
  directly on each plate and printing both visual-weight facts and alignment numbers beneath it.

Each plate carries its sample, path, level, width, weight axis status, design-system source and
commit, and DOM visual-weight counts. When a design-system source does not declare `data-weight`
rules, the weight axis runs as a no-op and is labelled as such on the cover and on every plate.

In CI, `samples.yml` prints both editions when it is dispatched (`gh workflow run samples.yml`), as the
`evidence-samples-compendium-<sha>` artifact. A pull request gets a review of the pages against its merge base instead, from
`pr-evidence.yml` once it is labelled `ready-to-merge` or on a `/evidence` comment, as
`evidence-samples-review-<sha>`.

## License

MIT, as the rest of the repository ([`LICENSE`](../../LICENSE)).
