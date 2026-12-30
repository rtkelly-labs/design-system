# AGENTS.md

Foundational design system for ryankelly.dev and personal web applications (`@rtkelly-labs/design-system`, published to public npm).

Package manager is **pnpm** (`node >=22`). The package is **ESM only** (`"type": "module"`, one
build, `dist/*.js`), and `verbatimModuleSyntax` is on: a binding used only as a type is imported
with `import type`, because anything else is emitted as a real import between two output files.

## Commands

Everything is a `pnpm` script; these are the ones whose names do not give them away.

| | |
|---|---|
| `pnpm tokens:build` | regenerate `src/theme.css` from `src/theme/levels.ts` — **required after any colour change** |
| `pnpm tokens:check` | fail if that generated file is stale |
| `pnpm tokens:design` | regenerate `tokens/palette.<level>.tokens.json` — the DTCG export |
| `pnpm tokens:design:check` | fail if a token file is stale **or orphaned** |
| `pnpm check:previews` | every component has an `X.preview.ts` beside it, and it was reviewed against the component's code as it is now; `pnpm previews:reviewed X` records that you looked |
| `pnpm check:slots` | every exported component carries `data-slot="<kebab-case name>"` or a typed alias; `pnpm slots:update` rewrites `api/slots.txt` after an intended change |
| `pnpm backgrounds:calibrate` | how bright each generated background is behind text, measured and written back; `--impact` prints it for other densities and brightnesses, and the drawing cost — needs a browser, so **not a gate** |
| `pnpm backgrounds:bench` | what animating them costs, `--tiles 8 --dpr 2` for the worst case — machine-dependent, **never a gate** |
| `pnpm check:contrast` | every role pair on every level, as arithmetic |
| `pnpm check:docs` | figures written in prose against the source they describe — `--list` for the census |
| `pnpm check:skills` | the agent-facing skills tree (`skills/**/SKILL.md`) parses and its frontmatter is schema-valid |
| `pnpm check:doc-snippets` | props and level names in documentation code fences against the built `dist/index.d.ts` — needs `pnpm build` |
| `pnpm check:component-docs` | every component carries a JSDoc — a ratchet, budget **11** |
| `pnpm check:component-contract` | refs, `displayName`, `recipe`, prop spreading, and no arithmetic or `data-slot` selector in a class name — the first four asked of each component, with what does not hold yet named in `KNOWN_GAPS`; the rest a per-clause ratchet |
| `pnpm check:licences` | every shipped package against `licenses.baseline.json`, default-deny |
| `pnpm check:reference-material` | unlicensed reference artwork stays out of the tree, and its catalogue stays in it |
| `pnpm check:lint-budget` | `react-hooks`, `jsx-a11y`, effects that need not be effects and `no-explicit-any` as a per-rule ratchet |
| `pnpm evidence:api` | the type surface as evidence, from a local build: every declaration file and the normalised API report; **not a gate** — the surface is data for Diffra, not a committed golden |
| `pnpm evidence:bytes` | byte sizes of shipped CSS, `dist/`, each import case and each dependency, from a local build — data for comparison, **never a gate**; `--out` writes the CI evidence part |
| `pnpm check:import-graph` | what a *subset* of imports reaches, bundled through the package name: fails on a package the subset does not use, an `export *` or a side-effect-only import left in `dist/` — `--list` for what each set reaches |
| `pnpm check:governance` | the repo's own rules: pinned SHAs, job ceilings, every gate wired, `rule N` resolving — `--list` for the census |
| `pnpm check:visual-coverage` | every component has an asserted story, or a stated reason |
| `pnpm check:docgen-props` | every documented component publishes its props, and the components manifest carries them |
| `pnpm check:story-conventions` | story title vocabulary, and an autodocs decision per component |
| `pnpm check:story-docs` | what a component page actually tells a reader — docs page, description, three samples, story captions, prop docs. A ratchet, ceiling **40** |
| `pnpm check:deployed` | the live Storybook against this build — deliberately **not** a PR gate |
| `pnpm ci:history` | where CI's minutes go: p50/p90 per job and step over recent runs, from GitHub's own timings — not a gate |
| `pnpm release:train --dry-run` | why the last train did or did not depart — assessment only, moves nothing |
| `pnpm check:tokens` | hue-named call sites, budget **0** — a colour is addressed by its job |
| `pnpm ansi:check` | terminal slot coverage **and** the committed fixture diff |
| `pnpm check:guardrails` | estate & consumer guardrails verifier (`.ls-lint.yml` CSS ban, token rules, escape hatches) |
| `pnpm test:types` | the public types as a consumer compiles them: assertions in `type-tests/` against the **built** `dist/index.d.ts` — needs `pnpm build`; see [`docs/testing.md`](./docs/testing.md) |
| `pnpm test:leaks` | the unit suite shuffled with no per-file isolation, N times — the detector `isolate: false` stands on; not a gate |
| `pnpm test:compose` | builds scenes nobody wrote, one seeded random edit at a time, and measures each; `--rules` tries the composition rules, `--check` fails on a defect that is not already pinned; not a gate, see [`docs/composition.md`](./docs/composition.md) |
| `pnpm test:explore` | random keys, clicks and pointing on the built stories that own the keyboard, checking focus after each — needs `pnpm build-storybook`; not a gate, see [`docs/testing.md`](./docs/testing.md) |
| `pnpm test:visual` | the baseline-free visual checks (application shapes, control rows, and each case's non-image assertions) — **in the pinned image only**; no golden images, see [`docs/visual-regression.md`](./docs/visual-regression.md) |
| `pnpm evidence:render` | the screenshot cases, for PR evidence — writes every image (`--update-snapshots=all`) and compares none; the non-image assertions still run |
| `pnpm test:a11y` | axe over every asserted story, on both Levels |
| `pnpm test:backgrounds` | every generated background, drawn by the canvas and compared with its SVG, which is the reference |
| `pnpm test:edges` | heavy panels and box nesting per asserted story, against `tests/edges.baseline.json` — see [`docs/edge-hierarchy.md`](./docs/edge-hierarchy.md) |
| `pnpm walkthrough` | screenshot every story on every level, for review rather than assertion |

Skills for React work here are in [`.claude/skills`](../../.claude/skills/README.md); the ones in `skills/` are for the package's consumers.

`pnpm lint` reports colour literals at the site that wrote them; in CI its errors are read out of `check:lint-budget`'s pass rather than a second one. `pnpm check:deps`,
`pnpm check:css` and `pnpm check:fonts` are ratchets with stated budgets.

## The five rules that are not discoverable

Everything else here you can find by reading the code. These five you cannot, and each has
cost real time:

1. **`src/theme.css` is generated.** `src/theme/levels.ts` is the only place a level name or a
   level colour is written. Edit that, run `pnpm tokens:build`, commit both.
2. **A token varies by Level or by Medium, never both.** Colour varies by Level and is picked at
   runtime; geometry and time vary by Medium and are picked at build time. `src/theme/media.ts`
   is the second axis, `theme.css` carries only the `web` Medium, and the prefixes do not
   overlap — `--ds-text-primary` is an ink, `--ds-type-body` is a size. See
   [`docs/adr/0004-two-axes-level-and-medium.md`](./docs/adr/0004-two-axes-level-and-medium.md).
3. **Colours are addressed by role, never by hue.** A component says `bg-surface-raised` or
   `text-intent-danger`, not `cyan`. See
   [`docs/adr/0001-hues-declared-below-roles.md`](./docs/adr/0001-hues-declared-below-roles.md)
   for why a hue layer exists anyway, and why components still may not touch it.
4. **There is exactly one interaction-primitive library, and it is `@base-ui/react`.** Adopt no
   second focus, popup, or keyboard-management library — two focus-management implementations in
   one tree is worse than either alone, and this rule bounds the churn the choice accepts. A
   component that needs interaction primitives reaches for Base UI or hand-rolls them; it never
   brings in a package that carries its own focus model. That bars `radix-ui` and anything
   depending on it, which includes `cmdk` (16 `@radix-ui/*` packages transitively).
   Headless state engines (`@tanstack/react-table`, `@tanstack/react-virtual`) and rendering-only
   chart engines (`@visx/*`, `@microcharts/react`) are separate concerns: they may compute or emit
   chart geometry, but they must not own focus, popups, keyboard handling, or chart interactions.
   Components own the accessible wrapper and interaction contract. The chart boundary and package
   rationale live in [`docs/adr/0005-chart-rendering-engines.md`](docs/adr/0005-chart-rendering-engines.md).
   Measured comparison of the interaction layer remains in [`docs/radix-vs-base-ui.md`](docs/radix-vs-base-ui.md).

5. **Merging to `main` does not deploy. The release train does.** The production domain follows
   the `production` branch, and only `.github/workflows/release-train.yml` advances it — on a
   schedule, at **08:00 and 16:00 UTC**, batching the day's merges into two deployments instead
   of one per merge. That is the whole point of it: the Vercel account is on a build quota, and
   merging ten times before lunch used to mean ten production builds.

   So `production` being behind `main` is the normal state between trains, not a fault. What
   *is* a fault is it being days behind — that means no train has departed, and the run log is
   where to look.

   The train holds rather than deploys when a deployment is already in progress, when CI on
   `main` failed, or when CI is still running. It departs when the pointer has drifted, when the
   deployed SHA is behind `main`, or when the last production deployment failed. To send one
   early, dispatch the workflow; `dry_run` prints the assessment and moves nothing, `force`
   advances the pointer even when the SHAs already match. `pnpm release:train --dry-run` runs
   the same assessment locally and is the fastest way to find out why a train did not depart.

   Five checks are deliberately excluded from the CI it consults — `deployment-drift`,
   `backup-main`, the samples' `parity`, and the evidence jobs `evidence` and `archive` — because
   they observe the deployment or a release already published, or record CI's output, rather than
   judge the code. Leaving
   `deployment-drift` in could deadlock: it fails when the live site is behind the pointer, and
   a redeploy is what fixes that.

## Where things are written down

Load these when the task is in them, not before.

| Topic | |
|---|---|
| **The manifesto and every design rule — start here** | [`DESIGN.md`](../../DESIGN.md) |
| **Is the system complete? The 1.0 capability matrix** | [`docs/capability-readiness.md`](./docs/capability-readiness.md) |
| The vocabulary in plain terms, if the glossary reads as jargon | [`docs/orientation.md`](./docs/orientation.md) |
| Domain vocabulary | [`CONTEXT.md`](./CONTEXT.md) |
| Technical decisions: how the system is built. A decision about how it looks goes in `DESIGN.md`, never here | [`docs/adr/`](./docs/adr/) |
| Theming in code — the ladder, and resolving a role | [`docs/theming.md`](./docs/theming.md) |
| What a theme declares, and what it can emit | [`docs/theme-taxonomy.md`](./docs/theme-taxonomy.md) |
| Where the base palette came from, and how it was solved | [`docs/palette-provenance.md`](./docs/palette-provenance.md) |
| Retired colours, and the five design eras | [`docs/colour-heritage.md`](./docs/colour-heritage.md) |
| Styling in TSX, the CSS ratchet, and the `data-slot` contract (every component and part carries one; `pnpm check:slots`, `api/slots.txt`) | [`docs/styling.md`](./docs/styling.md) |
| Shapes — rendering a page without its content, and its outline as text | [`docs/adr/0008-application-shapes.md`](./docs/adr/0008-application-shapes.md); `src/lib/shape.ts`; the archetype is `src/stories/shapes/` |
| Rendering deterministically — for capture, print, video | [`docs/deterministic-rendering.md`](./docs/deterministic-rendering.md); `ds-report --pdf` in the report package applies all three switches for paper |
| The reader's accessibility settings — colours, contrast, motion | [`docs/adr/0018-accessibility-is-the-readers-choice.md`](./docs/adr/0018-accessibility-is-the-readers-choice.md); `src/theme/preferences.ts` |
| Generated backgrounds — the contract, the numbers, and the review of each | [`docs/adr/0016-generated-backgrounds.md`](./docs/adr/0016-generated-backgrounds.md); [`docs/generated-backgrounds.md`](./docs/generated-backgrounds.md) |
| A component's preview — the summary and small drawing in the site's catalogue, and reviewing it when the component changes | [`docs/previews.md`](./docs/previews.md) |
| Drawing architecture — what a dash and a colour mean | [`docs/adr/0019-architecture-drawings.md`](./docs/adr/0019-architecture-drawings.md) |
| Edge hierarchy — the census, the gate, and the GOV.UK / Primer / Carbon benchmark | [`docs/edge-hierarchy.md`](./docs/edge-hierarchy.md) |
| Visual regression — determinism contract, operating instructions | [`docs/visual-regression.md`](./docs/visual-regression.md) |
| CI shape, and the screenshot walkthrough | [`docs/ci.md`](./docs/ci.md) |
| Evidence on a PR — before/after stills built (`/evidence`), video still a design; **evidence per commit** — `evidence-<part>-<sha>` artifacts, manifests, dedupe against the merge base, weekly `evidence-*` release assets for `main` | [`docs/evidence-pipeline.md`](./docs/evidence-pipeline.md) |
| Whole-page samples, the blind-trial harness and the samples compendium (`apps/samples`, outside the workspace, installed from a packed tarball) | [`../../apps/samples/AGENTS.md`](../../apps/samples/AGENTS.md); [`docs/adr/0013-samples-live-in-the-monorepo.md`](./docs/adr/0013-samples-live-in-the-monorepo.md) |
| Composition rules — what was tried, what came of it, and what enforces each | [`docs/composition.md`](./docs/composition.md) |
| Unit tests | [`docs/testing.md`](./docs/testing.md) |
| The published API surface | [`docs/api-surface.md`](./docs/api-surface.md) |
| Dependencies, and the ones held back | [`docs/dependencies.md`](./docs/dependencies.md) |
| Hosted Storybook, its domains, and the release train | [`docs/hosting.md`](./docs/hosting.md) |
| Workflow conventions, with the incidents behind them | [`docs/workflow.md`](./docs/workflow.md) |
| Outside reading, and what each idea changed here | [`docs/research.md`](./docs/research.md) |
| The applied evaluation: owner decisions D1–D11 and R6, and what is still open | [`docs/applied-evaluation.md`](./docs/applied-evaluation.md) |
| **Third-party reference material — licensing** | [`docs/reference-material.md`](./docs/reference-material.md) |

Standing analysis, written once and still true:
[`docs/surface-readiness.md`](./docs/surface-readiness.md),
[`docs/evaluation.md`](./docs/evaluation.md),
[`docs/gap-analysis.md`](./docs/gap-analysis.md) and
[`docs/storybook-benchmarks.md`](./docs/storybook-benchmarks.md) — the published
Storybook measured against seven public design systems, with the plan it produced.

---

## 🛑 Repository Conventions & Workflow Policy

Rule statements only. The reasoning, and the incidents that produced each one, are in
[`docs/workflow.md`](./docs/workflow.md) — read that before changing any of them.

**The numbering is shared.** Rule *n* here is rule *n* there, and workflow comments cite rules
by number. The two lists had drifted to eleven rules and nine, which silently re-pointed every
citation — nine sites cited "rule 9" for the timeout ceiling while rule 9 here was *Publishing*.
`pnpm check:governance` now fails if the numbers or the titles disagree, or if a `rule N`
citation names a rule that does not exist.

1. **Squash Merge Only**: all pull requests merge into `main` using **Squash and Merge**.
2. **Delete Branch on Merge**: feature branches are deleted immediately on merge.
3. **Linear History**: rebase onto `main` before merging; no merge commits.
4. **Publishing**: CI only stages. A push to `main` stages the release via npm Trusted Publishing — no tokens — and it becomes public when a maintainer approves it with 2FA (`npm stage approve <stage-id>`). Bump `package.json` in the PR. Comment `/publish-dev` to stage a prerelease; it needs the same approval before anyone can install it.
5. **No Golden Images**: nothing is asserted against a committed image. A visual change is shown as before/after evidence on the PR — the merge base and the head rendered in one pinned image, in one job (`pr-evidence.yml`) — and gates nothing. Colour is gated by arithmetic, structure by text. See [`docs/adr/0009-no-golden-images.md`](./docs/adr/0009-no-golden-images.md).
6. **Required Checks**: branch protection requires the aggregate check named **`ci`** (the smoke suite, every push) and the status **`regression`** (the printed reports, once the PR is labelled **`ready-to-merge`**; pending until then). The merge queue runs the suites a PR's `ci` left out (`docs/ci.md`). Both names are content-free and **must stay that way** — `shared-utilities` governance matches on the strings.
7. **New Components Are Enrolled**: every component has a row in the `tests/visual.spec.ts` tables, which enrols it in the a11y and edge suites and in PR evidence. `pnpm check:visual-coverage` is the gate, and its budget is **0**.
8. **Nothing Is Re-baselined**: a PR that changes rendering merges with its evidence. There is no approval step and no image to update; never commit anything under `tests/__snapshots__/`.
9. **Every CI Job Has A Ceiling**: every job carries `timeout-minutes`, a job that drives a browser runs in the pinned Playwright image and installs none, and an upload step uses `if: success() || failure()`, never `always()`.
10. **Direct Push Protection**: direct pushes to `main` are blocked; PRs required.
11. **Local Temp & Worktree Directory**: temporary files, local databases, scratch files and git worktrees go in the root `/temp/` directory (gitignored).
12. **Gitignored Local TODO File**: a root `TODO.md` file MUST exist for local task tracking and be gitignored.
13. **Auto-Merge Enabled**: PRs may enable auto-merge (squash).
14. **Pinned Action SHAs**: workflows MUST use 40-character commit SHAs with the version in a trailing comment, not mutable tags. `pnpm check:governance` enforces it.
15. **Script Language Policy**: automation scripts in `scripts/` MUST use the repository's approved language stack (JavaScript/TypeScript `.mjs`, `.js`, `.ts` for Node/pnpm). Alien scripting runtimes (`.py`, `.sh`, `.ps1`) are strictly prohibited and gated by CI.
