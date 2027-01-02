# AGENTS.md

`@umbound/design-system`: the design system for ryankelly.dev and every project beside it, published to npm.
Package manager is **pnpm**, Node 22 or later.

## The documents

| Question | |
|---|---|
| How should it look, and why? | [`DESIGN.md`](../../DESIGN.md) |
| Which design rules does code hold? | `pnpm rules` prints them |
| Why is it built this way? | [`docs/adr/`](./docs/adr/) |
| What does a word mean here? | [`CONTEXT.md`](./CONTEXT.md) |
| What is each kind of check for? | [`docs/testing.md`](./docs/testing.md) |
| How is it checked, published and deployed, and why? | [`docs/operations.md`](./docs/operations.md) |

**Documents hold decisions, and the implementation follows them.** Anything the code can answer is not written down: no
counts, sizes, timings, lists of files or gates, "not built yet" or "used to be". Name the command that prints it. A
measurement or an evaluation belongs in the pull request that uses it, and a plan belongs in an issue. Code explains itself
where it can ([root `AGENTS.md`](../../AGENTS.md)). When a decision changes, change its document in the same pull request,
and do not describe the old one.

**A new Markdown file fails `pnpm lint:fs`**, except a decision record, a skill, or the `README.md` and `AGENTS.md` of a
package. The others are named in the root `.ls-lint.yml`, and that list is for what the whole repository should read.

## Commands

Every command is in `package.json`. A `check:*` script fails when a rule is broken, says in its header what it holds, and
usually takes `--list`. These have names that do not explain them:

| | |
|---|---|
| `pnpm tokens:build` | regenerate `src/theme.css`; needed after any change under `src/theme/` |
| `pnpm tokens:design` | regenerate the token files and `machine.design.md` |
| `pnpm changelog` | what a consumer would notice since the last release, or in one: `pnpm changelog v0.20.0` |
| `pnpm previews:reviewed <Name>` | record that a component's summary and drawing are still right, after its code changed |
| `pnpm test:compose` | build layouts nobody wrote and measure them; see [`docs/testing.md`](./docs/testing.md) |
| `pnpm slots:update` | record an intended change to the public `data-slot` names |
| `pnpm edges:census`, then `pnpm edges:baseline` | record an intended change to how many heavy frames a story has |
| `pnpm test:leaks` | find which test left something behind, when one passes alone and fails in the suite |

## What the code does not tell you

1. **`src/theme.css` is generated**, and `src/theme/levels.ts` is the only place a colour is written. Commit both.
2. **A token varies by Level or by Medium, never both** ([ADR 0004](./docs/adr/0004-two-axes-level-and-medium.md)).
   `--ds-text-primary` is an ink and `--ds-type-body` is a size.
3. **Colours are addressed by role, never by hue** ([ADR 0001](./docs/adr/0001-hues-declared-below-roles.md)).
4. **`@base-ui/react` is the only interaction library** ([ADR 0021](./docs/adr/0021-one-interaction-library.md)).
5. **Merging to `main` does not deploy.** The release train does ([`docs/operations.md`](./docs/operations.md)).
6. **A component is added when a consumer needs it**, not because another system has one.
7. **A constant is written once.** One module's stays in that module. When a second needs it, it moves to `src/constants`,
   which holds nothing else.
8. **A chart is its own drawing and its own marks.** The rest is shared: `useChartRoom` for its width, `useChartCursor`
   for the pointer and the keyboard, `ChartFigure` for what is around it, and `src/lib/chartText.ts` for its words.

Skills for React work here are in [`.claude/skills`](../../.claude/skills/README.md). The ones in `skills/` are for the
package's consumers.

## Repository conventions

Workflows and comments cite these by number, so a number is never reused. `pnpm check:governance` holds the ones a
script can.

1. **Squash Merge Only.**
2. **Delete Branch on Merge.**
3. **Linear History**: rebase onto `main`, with no merge commits.
4. **Publishing**: CI only stages a version. A maintainer approves it with 2FA. Bump `package.json` in the pull request.
   There is no changelog to edit: a pull request's title and first paragraph are its entry, so write them for a consumer.
   A breaking one has `!` in its title and a paragraph that starts `**Breaking:**` and says what to do. CI refuses it
   without.
5. **No Golden Images**: nothing is asserted against a committed image ([ADR 0009](./docs/adr/0009-no-golden-images.md)).
6. **Required Checks**: `ci` and `regression`. Never rename either.
7. **New Components Are Enrolled**: each has a row in `tests/visual.spec.ts`, a place in `tests/composition/enrolment.ts`
   and an `X.preview.ts` beside it.
8. **Nothing Is Re-baselined**: a change to how something looks merges with its evidence. Never commit anything under
   `tests/__snapshots__/`.
9. **Every CI Job Has A Ceiling**: `timeout-minutes` on every job, the pinned Playwright image for every job that drives a
   browser, and `if: success() || failure()` on an upload, never `always()`.
10. **Direct Push Protection**: `main` changes only by pull request.
11. **Local Temp & Worktree Directory**: scratch files and worktrees go in the root `/temp/`, which is ignored.
12. **Gitignored Local TODO File**: a root `TODO.md`, for this machine only.
13. **Auto-Merge Enabled**: squash.
14. **Pinned Action SHAs**: 40 characters, with the version in a comment beside it.
15. **Script Language Policy**: `scripts/` is JavaScript or TypeScript. No Python, shell or PowerShell.
