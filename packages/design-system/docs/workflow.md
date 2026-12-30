# Workflow and repository conventions

**Parent:** [`AGENTS.md`](../AGENTS.md)

The rules in `AGENTS.md` § *Conventions*, with the reasoning and the incidents behind each one.

---

## 🛑 Repository Conventions & Workflow Policy

1. **Squash Merge Only**: All pull requests must be merged into `main` using **Squash and Merge** exclusively.
2. **Delete Branch on Merge**: Feature branches must be automatically or manually deleted immediately upon merge into `main`.
3. **Linear History**: Maintain a strictly linear history. Rebase feature branches onto `main` before merging; no merge commits allowed.
4. **Publishing (npm, trusted publishing)**:
   - CI never makes a version public. `publish-package.yml` runs `npm stage publish` with npm **Trusted Publishing** (OIDC) — no tokens anywhere — and a staged version becomes public only when a maintainer approves it with 2FA: `npm stage approve <stage-id>`, or the Staged Packages tab on npmjs.com. `npm stage list @rtkelly-labs/design-system` shows what is waiting; `npm stage reject <stage-id>` discards one.
   - Stable releases are staged automatically from pushes to `main`. Bump `package.json` version in the PR; the workflow skips versions that are already public or already staged. The `v<version>` tag is created by a run of the commit that carries that version, after the approval: rerun that version's own workflow run from the Actions tab. A later push tags it only while `main` still carries the same version. Creating the tag starts `reports.yml` on it, which attaches the Design Manifesto and the Compendium (HTML and PDF) to the GitHub release; those files are release assets and are never in the npm tarball.
   - Dev prereleases: comment **`/publish-dev`** on a PR to stage `<version>-dev.<pr>.<sha>` under the `dev` dist-tag (`publish-dev-command.yml` dispatches the trusted workflow on the PR branch, which comments the stage id on the PR). Once approved, consumers test with `pnpm add @rtkelly-labs/design-system@dev`.
   - The trust relationship on npmjs.com allows stage publish only, so a workflow edit that restores `npm publish` is refused by the registry.
   - The Tailwind contract consumers import is **`theme.css`** (`@theme` tokens, per-level and polarity variants, `@source`) — now **generated** from `src/theme/levels.ts`; `styles.css` layers fonts + global resets on top. There is no JS tailwind preset — do not reintroduce one.
5. **No Golden Images** — the reasoning is [ADR 0009](./adr/0009-no-golden-images.md), and the operating reference is [`docs/visual-regression.md`](./visual-regression.md); these are the rules:
   - Nothing is asserted against a committed image, and `tests/__snapshots__/` is gitignored. 229 baselines and the `/update-snapshots` workflows were removed because re-baselining was the slowest step in landing a change, for people and for agents, on a pre-release package.
   - A visual change is **shown, not gated**: `pr-evidence.yml` renders the PR's merge base in a worktree, then the head, in the same pinned image and the same job, and posts every changed case as before/after/diff — once the PR is labelled `ready-to-merge`, or earlier on a `/evidence` comment. `regression` waits for it to finish and ignores what it finds. Both sides share one environment, so the comparison is exact without anything committed.
   - Colour is gated by arithmetic (`check:contrast`, including `auditHueAgreement`); structure that has a right answer by text (application-shape outlines, `api/slots.txt`) or by renders compared within one run (`test:visual`).
   - **Clean URLs must stay off in the static server.** `serve` enables them by default, which 301s `/iframe.html?id=<story>` to `/iframe` and **drops the query string**; Storybook then renders "No Preview", and evidence would compare two placeholders. Both Playwright configs pass `--config ../serve.json` (`cleanUrls: false`), and `tests/story-ready.ts` fails a run that reaches a non-render.
6. **Required Checks** — all of these run before every merge, spread across four
   parallel jobs in `ci.yml`; see § *CI Shape* for which job runs what and why.
   One exception, and only one: the `visual` job's gates may be satisfied by a
   **verdict those exact inputs already earned** — the same
   `scripts/render-inputs.mjs` hash on the same runner image — and then are
   skipped rather than re-run. Only on a pull request; the merge queue always
   runs them in full, which is what checks the key. (A push to `main` does not
   repeat the suites the queue passed on that same commit; with no such queue
   run it runs them all. See [`docs/ci.md`](./ci.md).) `visual` is sharded, so the
   verdict is recorded by the `record` job, which needs every shard to have
   passed and to have computed the same key, as a miss — never by a shard, and
   never on a pull request, so the key means every suite of the required check passed. `pnpm check:governance`
   holds the exception to that shape: no other job may read the verdict, the
   lookup is pull-request-only, the recorder never runs on one, and the key
   names both the input hash and the image.

   **Smoke, then the rest.** `ci.yml` on a pull request is the smoke suite: lint,
   types, unit tests, the builds and `test:visual`. The accessibility, edge and
   background suites, the applied site and the samples run there only when the
   pull request edits what they are about; otherwise the merge queue is the
   first to run them, and it always runs all of them, in full. **Nothing may be
   cut from both**, with one exception the owner accepted: the phone-width accessibility scans of
   components with no phone-width case run once a day on `main` (`a11y-daily.yml`). See "Most suites wait for the queue" in [`docs/ci.md`](./ci.md).
   Labelling the PR **`ready-to-merge`** runs `regression.yml`, which prints the
   reports and waits for the PR evidence, on that push and every later one
   while the label stays. It reports as the
   commit status **`regression`**: *pending* with "Add the ready-to-merge label
   to check the reports and queue" until then, so it blocks the merge without reading
   as a failure. It is a status rather than a job because a job skipped by its
   `if:` reports Success, and a required check that reports Success merges.
   Commits pushed with
   `GITHUB_TOKEN` start no workflow, so after a bot's commit remove and re-add
   the label to run the gate on the new head.

   Branch protection requires the aggregate check named **`ci`** and the status
   **`regression`**. `ci` is the `verify` job (the
   `verify` job), which passes only if all four jobs do. That name is
   deliberately content-free, and **must stay that way**: the string is what
   branch protection and `shared-utilities`' governance map match on. It used to
   list what CI did, and splitting the single job into three silently rewrote it
   — the map went on requiring a job that no longer reported, so every PR failed
   `repo-governance verify-pr-checks` with all seven checks green. Rename the
   four jobs below freely; never rename `ci`:
   - `pnpm tokens:check` (theme.css matches `src/theme/levels.ts`)
   - `pnpm tokens:design:check` (the DTCG export in `tokens/` is neither stale nor orphaned)
   - `pnpm check:contrast` (every role pair, every level)
   - `pnpm check:docs` (figures written in prose against the source they describe)
   - `pnpm check:doc-snippets` (props and level names in documentation code fences,
     against the built `dist/index.d.ts`)
   - `pnpm check:skills` (the agent-facing `skills/**/SKILL.md` tree parses, frontmatter
     included — `@tanstack/intent`'s validator)
   - `pnpm check:component-docs` (every component carries a JSDoc — a ratchet)
   - `pnpm check:component-contract` (refs, displayName, recipe, prop spreading, arithmetic and `data-slot` selectors in class names — the first four per component)
   - `pnpm check:slots` (every exported component carries a kebab-case `data-slot`, or a typed alias)
   - `pnpm check:previews` (every component has a preview beside it, reviewed since its code last changed; `docs/previews.md`)
   - `pnpm check:licences` (every shipped package against a default-deny baseline)
   - `pnpm check:reference-material` (unlicensed reference artwork stays untracked, its catalogue stays tracked)
   - `pnpm check:lint-budget` (the one ESLint pass: errors fail outright, warnings as a per-rule ratchet)
   - `pnpm test:a11y` (axe over every asserted story, on both Levels)
   - `pnpm test:edges` (heavy panels and box nesting per asserted story, as a ratchet)
   - `pnpm test:backgrounds` (each generated background on a canvas, compared with its SVG)
   - `pnpm check:css` (styling-in-CSS ratchet)
   - `pnpm check:tokens` (hue-named call sites, budget 0)
   - `pnpm ansi:check` (terminal slot coverage and the committed fixture diff)
   - `pnpm check:fonts` (every self-hosted family reachable from a `--ds-font-*` stack)
   - `pnpm check:deps` (dependency reasons, sections and usage)
   - `pnpm check:governance` (this list, and the rest of the rules on this page)
   - `pnpm check:visual-coverage` (every story asserted or excluded with a reason)
   - `pnpm check:docgen-props` (every documented component publishes its props)
   - `pnpm check:story-conventions` (title vocabulary, and an autodocs decision per component)
   - `pnpm check:story-docs` (what a component page tells a reader — a ratchet, ceiling 41)
   - `pnpm typecheck`
   - `pnpm test:coverage` (unit and V8 coverage — see "Unit Tests" below)
   - `pnpm build`
   - `pnpm test:types` (the public types, compiled as a consumer compiles them, against the built `dist/index.d.ts`)
   - `pnpm check:import-graph` (what a subset of imports reaches — `Button` alone, one Base UI control, the blog's twelve names — and no `export *` or side-effect-only import in `dist/`)
   - `pnpm build-storybook`
   - `pnpm test:visual` (Linux CI)
   - the applied site in `apps/site` (the `site` job): this package built, then
     the site's docgen, lint, colour scan, typecheck and static export against
     that `dist/` — the one Next.js App Router consumer the repo builds

   This list is a copy of what `ci.yml` runs, introduced with the words "all of
   these run on every PR", and four of thirteen entries were missing when
   `check:governance` was written — `check:tokens`, `ansi:check`, `check:fonts`
   and `tokens:design:check`, the last of which ran nowhere at all. `check:docs`
   made it five: it landed in #146 with a row in `docs/ci.md`'s table and no
   entry here, which is the first thing this gate caught on the change that
   followed it. The gate now
   compares this list, the table in `docs/ci.md` and the workflow itself, in
   both directions. Adding a gate means adding it in three places, and the third
   is a required check rather than a courtesy.
7. **New Components Are Enrolled**: add the story and one `CASES` row in
   `tests/visual.spec.ts`. The row enrols the component in the a11y and edge
   suites and in PR evidence, where it shows as *new*; there is nothing to
   generate or approve.
   This is not a convention you have to remember: `pnpm check:visual-coverage`
   reads Storybook's own build index and fails when a **component** has no
   asserted story and no `EXCLUDED` entry giving a reason. The budget is **0** and
   should stay there. It counts components, not stories: **one representative
   story per component**, because breadth across components is worth more than
   depth within one. It also catches the reverse: an `id` in the spec that
   Storybook no longer builds. `tests/visual.spec.ts` is a table for this reason
   — adding a component means adding a row, and the id appears exactly once.
8. **Nothing Is Re-baselined**: a change that alters rendering merges with its
   evidence comment, and the next PR's "before" is this one's "after". There is
   no approval step, no `/update-snapshots`, and no image to commit. If a
   rendering change needs a decision, the reviewer makes it on the evidence, not
   by approving a new picture.
9. **Every CI Job Has A Ceiling, And Browser Installs Retry**: a job with no
   `timeout-minutes` inherits GitHub's six-hour default, and a run killed at
   that limit is reported as **`cancelled`**, not failed — a red mark that
   names no step and suggests someone pressed a button. That is exactly how
   `main` went red on `dafbc1f`: `playwright install --with-deps` hung on both
   `ci.yml` and `storybook-walkthrough.yml`, burned six hours each, and a
   manual re-run of the identical SHA passed in two minutes. So: every job
   carries a `timeout-minutes`. The install that hung no longer exists: every
   job that drives a browser runs in the pinned Playwright image
   (`mcr.microsoft.com/playwright:v1.66.1-noble@sha256:…`), which carries Chromium and its
   libraries, so nothing reaches apt or Playwright's CDN at run time. It
   replaced `install-playwright`, a bounded-and-retried install that also had to
   strip vendor apt sources after a corrupt Google index failed every run on
   9 Sep. `pnpm check:governance` fails a job that renders outside the image, a
   tag without a digest, an image at a version the lockfile does not pin, or any
   `playwright install`. Use `pnpm exec`,
   never `npx`, for anything Playwright: `npx` falls back to fetching the
   latest published CLI, and a Playwright other than the lockfile's installs a
   different Chromium — which under `maxDiffPixels: 0` moves every baseline
   rather than failing loudly. Related: `if: always()` on an upload step also
   fires on cancellation, so paired with `if-no-files-found: error` it turns
   every cancelled run into a failing step. Use `if: success() || failure()`.


10. **Direct Push Protection**: direct pushes to `main` are blocked; every change
    arrives as a pull request. This is the rule the other nine hang off — squash
    merge, linear history and the required check are all settings on a branch
    nothing can bypass.
11. **Local Temp & Worktree Directory**: temporary files, local databases, scratch
    files and git worktrees go in the root `/temp/` directory, which is gitignored.
    One ignored directory rather than a growing list of patterns: a worktree is a
    full checkout, and the first time one lands somewhere else the diff is the
    entire repository. `/temp/` and `temp/` are both ignored, because a worktree
    created from inside a worktree resolves the path differently.
12. **Gitignored Local TODO File**: a root `TODO.md` MUST exist for local task
    tracking and MUST be gitignored (both `TODO.md` and `todo.md`, for a
    case-insensitive filesystem). It is a scratchpad, not a plan of record —
    anything that outlives a session belongs in an issue, and anything that
    explains a decision belongs in `docs/`. Committing it turns a private working
    list into a document reviewers are entitled to read as intent.
13. **Auto-Merge Enabled**: PRs may enable auto-merge (squash). Safe only because
    rule 6 makes `ci` a single aggregate check that is *required* — auto-merge
    waits on required checks, so an unrequired check going red would be merged
    straight past. That is the load-bearing relationship between these two rules,
    and it is why `verify` runs with `if: always()`: a skipped required check is
    indistinguishable from one still running, and auto-merge would wait forever.
14. **Pinned Action SHAs**: workflows MUST reference third-party actions by
    40-character commit SHA, never a mutable tag, with the version in a trailing
    comment (`uses: actions/checkout@3d3c42e… # v7.0.1`). A tag is a promise that
    someone else's future commit will run with this repository's `GITHUB_TOKEN`,
    against a tree that can publish to npm through Trusted Publishing — and `v4`
    is a *moving* ref, retagged by its author whenever they choose. This rule was
    written early and honoured in exactly one workflow: when `check:governance`
    was added it found 24 of 25 sites on a mutable tag, four months after the
    rule was recorded. Local actions (`./.github/actions/*`) are this repository
    and need no pin. One action, one SHA, repo-wide — two different SHAs for the
    same action means a bump landed in some workflows and not the rest, which is
    how the pinned one goes stale unnoticed. `check:governance` enforces all of
    it, including the trailing comment: a bare SHA cannot be reviewed or bumped
    without archaeology.
15. **Script Language Policy**: automation scripts in `scripts/` MUST use the repository's approved language stack (JavaScript/TypeScript `.mjs`, `.js`, `.ts` for Node/pnpm). Alien scripting runtimes (`.py`, `.sh`, `.ps1`) are strictly prohibited and gated by CI.
