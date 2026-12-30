---
status: accepted
---

# No golden images in the repository

Changes the visual half of AGENTS.md rules 5, 7 and 8. Builds on
[`0008`](./0008-application-shapes.md), whose shape checks need no committed image.

## Context

The visual suite asserted 229 Playwright screenshots against PNGs committed under
`tests/__snapshots__/`, at `maxDiffPixels: 0`. Any change that moved a pixel turned the required
`regression` status red until someone commented `/update-snapshots`, a bot rendered new baselines in
the pinned image and pushed them, and a fresh push or label toggle re-ran CI against them, because
GitHub starts no run from a `GITHUB_TOKEN` push. A rendering change took at least three round trips
to land, and an agent pushing a change could not complete any of them itself.

That cost bought less than it looked. A re-baseline is an approval, and an approval given to unblock
a merge is not a review. Colour was never gated by pixels (rule 5 already said arithmetic does), and
`pr-evidence.yml` was already rendering the merge base and the head and posting the difference, which
is what a reviewer actually reads. The package is pre-release: rendering changes are frequent and
intended.

Diffra, the evidence tool these repositories adopt, takes the same view: a pull request is compared
with the commit it branched from and with recent history, never with a promoted, trusted baseline.
Its visual comparison is not built yet.

## Decision

**Nothing in this repository is asserted against a committed image.**

1. **The baselines and the machinery that maintained them are removed**: the 229 PNGs (and
   `tests/__snapshots__/` is gitignored), `update-snapshots.yml`, `update-snapshots-command.yml`,
   the two `test:visual` update scripts, and the unimplemented dispatch-token design that
   existed only to make `/update-snapshots` re-trigger CI.

2. **A visual change is shown, not gated.** `pr-evidence.yml` renders the PR's merge base in a
   worktree, then the head, in the same pinned image and the same job, and posts each changed case as
   before/after/diff. Both sides share one environment, so the comparison is exact without anything
   committed. It was already this for stacked PRs; it is now this for every PR.

   *Amended, December 2026:* the merge base is drawn again only when it has to be. `main` renders every
   case on each commit and keeps the set, and renders of one tree in one image are the same bytes, so that
   set is the "before" when it is complete and from the same image. Still nothing is committed or approved.

3. **The story tables stay.** `CASES`, `MOBILE_CASES` and `INTERACTIONS` in `tests/visual.spec.ts`
   remain the asserted stories, which the a11y suite, the edge hierarchy, story selection and PR
   evidence enrol from, and `check:visual-coverage` still requires every component to have one. Their
   screenshots are taken only under `DS_EVIDENCE=1`, which the evidence workflow sets.

4. **What runs as `test:visual` in CI is what needs no image**: claims proved by comparing renders
   taken in the same run, the first being that an application shape does not depend on its content,
   and every case's assertions that are not a picture — a floating element inside the viewport, no
   compositor layer at the narrow width, focus landing and a listbox opening, a sticky header
   painting above what scrolls under it. Only the screenshot waits for `DS_EVIDENCE=1`.

5. **The rules change, not their numbers.** Rule 5 becomes *No Golden Images*, rule 7 *New Components
   Are Enrolled*, rule 8 *Nothing Is Re-baselined*. The required check names `ci` and `regression`
   are unchanged, because branch protection and `shared-utilities` governance match on them.

## Consequences

- **A rendering regression no longer blocks a merge.** It appears in the PR's evidence comment, and
  catching it is the reviewer's job. That is the trade, taken deliberately while the package is
  pre-release. The checks that do gate — contrast arithmetic, a11y, the edge hierarchy, slots, the
  API surface, application-shape outlines — are unaffected.
- **Every PR renders twice** (until December 2026, see 2). The evidence job builds Storybook and renders the
  asserted stories for the merge base as well as the head, which costs a few minutes on a job that gates nothing.
- **Evidence has no memory.** A PR comment shows one comparison and is gone when the PR closes. History
  across commits, noise handling and a summary an agent can read are what Diffra will add: the render
  step's images and manifest are the input it would record per commit.
- **Re-adding a gate is possible later.** If a class of regression keeps slipping through review, the
  answer is a check with a right answer (an outline, a geometry assertion, a contrast rule), or a
  Diffra finding, before it is a committed picture.

## Alternatives considered

- **Keep the goldens and automate re-baselining.** It removes the clicks but not the meaning: a
  baseline re-recorded automatically on every change is not a check.
- **A hosted visual-review service.** It moves the baselines out of the repository but keeps the
  approval step, which is the part being removed.
- **Keep goldens for a handful of core components.** It keeps all of the machinery for a fraction of
  the coverage. If one component needs pinning, a structural or arithmetic check says why.
