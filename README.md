# design-system-samples

Whole product pages built on [`@rtkelly-labs/design-system`](https://github.com/rtkelly-labs/design-system),
and a harness for judging variants of them **blind, side by side**, while they run.

| Sample | Source |
|---|---|
| Kanban board, Inbox, Settings, Calendar, Editor workbench | this repo (`src/apps/`) |
| SaaS landing page, Observability console, Review report, Pull request review | compositions the package exports |

## Quick start

```bash
pnpm ds    # pack the design-system (default: its main branch), then install everything
pnpm dev   # http://localhost:8131
```

`pnpm ds npm:0.21.0`, `pnpm ds git:<ref>` and `pnpm ds path:../design-system` switch the source. Each
one is packed into the same tarball npm would serve, so what the samples see is what any consumer of
the package gets.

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

A variant is a commit of this repo (optionally against another design-system release or ref), built
and served statically, or the URL of a dev server you already run. See [AGENTS.md](AGENTS.md#experiments).

**How blind it is.** The harness keeps the mapping server-side and shuffles ports per session, and both
panes appear together. Devtools still show the URLs, and you may recognise your own variant: blinding is
strongest when the differences are subtle, when someone (or something) else made the variants, and
with several trials per pair.

## Samples Compendium (A4 HTML & PDF)

```bash
pnpm compendium                                            # installed design-system -> compendium/{index.html,compendium.pdf}
pnpm compendium --variant git:origin/main --variant npm:0.21.0   # side-by-side comparison plate by plate
pnpm compendium --variant a=git:origin/main --variant b=path:../design-system
pnpm compendium --samples kanban,inbox --widths phone --weights strong,quiet
```

`pnpm compendium` builds the static export (or reuses cached variant builds via `harness/variants.ts`),
captures every reachable application path listed in `harness/compendium/paths.ts` across every theme
level (`?level=`) and two viewport widths (`desktop` 1280×800 and `phone` 390×844), and prints an A4
compendium to `compendium/index.html` and `compendium/compendium.pdf` (gitignored).

Each plate carries its sample, path, level, width, weight axis status, and design-system source and
commit. When a design-system source does not yet declare `data-weight` rules (PR #509), the weight axis
runs as a no-op and is labelled as such on the cover and on every plate.

## License

MIT
