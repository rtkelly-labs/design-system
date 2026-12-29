---
status: accepted
---

# The samples live in the monorepo

Supersedes the line in [`0008`](./0008-application-shapes.md) that put the samples in a repository of
their own.

## Context

`rtkelly-labs/design-system-samples` held whole product pages built on the package (Kanban, Inbox,
Settings, Calendar, Editor workbench, plus the compositions the package exports), a harness for
judging variants of them blind, side by side, and a compendium generator that prints every sample on
every level as an A4 summary and detail edition with DOM facts and alignment metrics.

Two things it is for both belong here. **The compendium is evidence**: it is what a design-system
change looks like on whole pages, and evidence is kept beside the change it shows
([`evidence-pipeline.md`](../evidence-pipeline.md)). **The samples are documentation examples**:
pages a reader can open to see the system applied, which is the job `apps/site` does for single
components.

A separate repository cost more than it bought. A package change could only be seen in the samples
after it merged (they tracked `git:origin/main`, and a daily build caught breakage the day after); a
change that needed both sides took two pull requests in two repositories; showing the compendium on
a design-system pull request would have needed a cross-repository token; and every repository-level
file (workflows, templates, policy) was a second copy to keep in step.

## Decision

**The samples move to `apps/samples`, with their history** (`git subtree add`, not squashed). The
blind-trial harness and the compendium generator stay with them in `apps/samples/harness`: they
exist only to judge and print these pages, and nothing else in the monorepo uses them.

1. **The package still arrives as a packed tarball, never a link.** `scripts/design-system.mjs`
   builds `packages/design-system` and `npm pack`s it, and the samples depend on the tarball
   (`file:temp/design-system.tgz`). A `workspace:` or `link:` dependency would skip the `files`
   allow-list and resolve a second React from the package's own `node_modules`, which are the two
   ways a consumer breaks that no package gate sees. The default source becomes `local`, the
   package in the same checkout; `git:<ref>`, `npm:<version>` and `path:<checkout>` still work, and
   the parity check (a release built from git packs byte for byte to the registry's tarball) moves
   with them as `samples-parity.yml`.

2. **The samples are outside the pnpm workspace, with their own lockfile.** The root
   `pnpm-workspace.yaml` excludes `apps/samples`, and `apps/samples/pnpm-workspace.yaml` makes it its
   own pnpm root. Inside the workspace the tarball's integrity would sit in the root
   `pnpm-lock.yaml` and change with every package change, so every design-system pull request would
   carry a lockfile diff, and `pnpm install --frozen-lockfile` in CI would fail on any of them that
   did not. Outside it, the root lockfile never mentions the samples. The samples' own lockfile
   moves the same way it always did: its design-system entry follows the source, the samples
   install without `--frozen-lockfile`, and the file is committed when the samples' own
   dependencies change, not for that entry alone.

3. **CI is one job, gated where the samples break and evidence where they do not.** `samples.yml`
   runs on pull requests and `main` pushes that touch `packages/design-system/**` or
   `apps/samples/**`: it packs the package from the commit under test, installs the samples from the
   tarball, and runs lint, the colour scanner at budget zero, typecheck, the harness tests and the
   static export as ordinary checks. The compendium follows in the same job and the same pinned
   Playwright image: the summary edition on a pull request, both editions on `main`, uploaded as
   `evidence-samples-compendium-<sha>`, `continue-on-error` throughout. A dispatch takes another
   design-system ref, a second ref to compare plate by plate, and the edition.

   *Amended, December 2026:* the evidence left the required check. A pull request no longer prints
   the summary edition; `pr-evidence.yml` compares its pages with the merge base's when it is
   labelled `ready-to-merge`, or on `/evidence`. The merge queue stopped
   printing the compendium later that month, and only a dispatch prints it now.

4. **The samples' Playwright is pinned to the root's.** The render image carries one Chromium, built
   for the root lockfile's Playwright. `check:governance` holds `apps/samples/pnpm-lock.yaml` to
   the same version.

5. **Results stay local.** Verdicts (`results/*.jsonl`) carry free-text reasons and the repository
   is public, so they stay gitignored, as before; so does the compendium output.

## Consequences

- **A design-system pull request shows its effect on whole pages, and a breaking change to a
  consumer fails there.** The samples build against the commit under test, not yesterday's `main`.
- **The samples are a required check.** The owner's rule: the examples are documentation, so they
  must build and work on every change. `ci.yml` calls `samples.yml` as its `samples` job, and
  `verify` (the required `ci` check) fails when it does. It runs on every pull request, `main` push
  and merge-queue commit, with no path filter, because a required check that does not run leaves the
  pull request waiting.
- **CI cost is bounded by when evidence runs.** A pull request prints no edition; its pages are
  compared with the merge base's once it is ready. A superseded push is cancelled with the rest of
  `ci`.
- **A red samples run on `main` holds the release train**, as a red `reports.yml` does: the train
  consults every check on the commit, and a sample that no longer builds is a consumer the package
  broke. `samples-parity.yml` is the exception, excluded with the train's observers: it checks a
  release already published, and its weekly run lands on whatever `main` is.
- **The lockfile rule is a convention, not a gate.** Nothing fails if the samples' lockfile is
  committed with only a moved design-system entry; it is noise, not breakage.
- **A blind-trial variant is a monorepo commit.** The harness builds `apps/samples` at that commit,
  against the package at the same commit by default. Commits from before the move have no
  `apps/samples` (the imported history keeps the old layout at the repository root) and are refused
  by name.
- **The integration with the evidence archive is pending.** When the archive from #512 lands,
  `samples-compendium` joins its list of parts and `main` drops to its 7-day artifact tier; until
  then `main` keeps the artifact for 30 days.
- **A squash merge would flatten the imported history.** Rule 1 squashes every pull request. The
  pull request that lands this needs a merge that keeps the subtree's commits, or the history is
  lost and only this decision records where the samples came from.

## Alternatives considered

- **Keep the separate repository and add a cross-repository token.** It keeps every cost in Context
  and adds a secret to rotate.
- **Samples inside the workspace, depending on `workspace:*`.** The cheapest install, and exactly
  the dependency the tarball rule exists to forbid.
- **Inside the workspace, depending on the tarball.** It keeps the tarball rule, but the tarball's
  integrity lands in the root lockfile and moves with every package change, on every pull request.
- **Move the harness and compendium generator into a package of their own.** Nothing outside the
  samples uses them yet; splitting them would be churn without a second consumer.
