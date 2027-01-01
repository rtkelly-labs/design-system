# Operations

The decisions behind checking, evidence, publishing and deployment. The workflows say what runs; this says why it
is that way, and names the hazards no check catches.

| To find out | Run |
|---|---|
| which gates are wired, and where | `pnpm check:governance --list` |
| where CI's minutes go | `pnpm ci:history` |
| how the package measures up, and what would raise it | `pnpm score --run` |
| why the last release train did or did not leave | `pnpm release:train --dry-run` |
| which packages are published, and at what version | `pnpm version:check` |
| what a release would stage | `pnpm release:stage --dry-run` |
| whether the live site matches this build | `pnpm check:deployed` |

## Checks before a merge

- **Two names are required: `ci` and `regression`.** Branch protection and the governance map in `shared-utilities`
  match on the strings, so they describe nothing and are never renamed. Every other job may be.
- **`ci` is one aggregate job.** It fails unless every job passed or was skipped for a reason it knows.
- **`regression` is a commit status, not a job**, because a job skipped by its `if:` reports success, and a required
  check that reports success merges. It is pending until the pull request is labelled `ready-to-merge`.
- **A pull request runs what usually fails**: lint, types, unit tests, builds and the visual checks. The long suites
  wait for the merge queue unless the pull request edits what they are about. **Nothing may be cut from both**, with one
  exception the owner accepted: components with no phone-width case are scanned for accessibility at that width once a
  day on `main`. A failure there stops the release train: fix the component and give it a phone-width case.
- **`main` does not repeat what the queue passed** on the same commit.
- **A new gate goes in `gates`, `unit` or `package`.** It goes in `visual` only if it needs the built Storybook in a
  browser: that job is the slowest.
- **Every job that renders uses one pinned Playwright image**, at the version the lockfile pins. A comparison means
  something only when nothing else moved.

What no check will tell you:

- When the queue drops a pull request, the failure is in its `merge_group` run, not on the pull request:
  `gh run list --event merge_group`.
- A commit pushed with `GITHUB_TOKEN` starts no workflow. After a bot's commit, remove and add the label again.
- An `issue_comment` workflow runs the default branch's copy of itself, so a change to one does nothing on its own
  pull request.
- Use `pnpm exec`, never `npx`, for Playwright. `npx` can fetch another version, and with it another browser.

## Evidence

Evidence is what CI produced, kept so that two commits can be compared. **It is never a gate.** Sizes, timings, the
type surface and pictures are data; a threshold on any of them gets raised until it means nothing.

- **A visual change is shown, not approved.** The pull request's merge base and its head are drawn in the same image, and
  the difference is posted. `main` keeps what it drew, and that set is the "before" when it is complete and from the same
  image. See [ADR 0009](./adr/0009-no-golden-images.md). It runs when the pull request is
  labelled `ready-to-merge`, or on a `/evidence` comment.
- **Every part is named `evidence-<part>-<sha>`** and listed in a manifest. A pull request's parts expire; `main`'s are
  published as assets of a daily `evidence-<UTC date>` prerelease and kept. Readers also find the
  `evidence-<ISO week>` ones.
- **A part whose content did not change is not stored again.** The manifest points at the commit that stored it.
- **DS-Score is evidence too.** `pnpm score` adds up what the other checks measure, and a pull request's run shows what
  moved. A broken invariant caps it, and the check that owns the invariant is what blocks the merge. How it is worked
  out is in `scripts/score-math.mjs`.
- A reader such as Diffra uses the manifest and `node scripts/evidence.mjs resolve`. That script's header is the
  contract.

## Publishing

CI stages a version and a maintainer makes it public with 2FA (`npm stage approve <stage-id>`), so nothing that can
push to this repository can publish alone. Publishing uses npm's trusted publishing and there is no token. The trust
relationship allows staging only, so a workflow edited to run `npm publish` is refused.

- **Every published package is one release** ([ADR 0022](./adr/0022-what-the-package-ships.md)): one version, one build,
  one packed check, and one workflow run that stages them all, a package after the ones it depends on. The workflow holds
  the permissions and a script decides the rest, so it can be tested and run by hand.
- **Stable**: `pnpm version:set <x.y.z>` in the pull request, and the merge stages every package. Each is approved
  separately. The tag is made once all of them are public, at the commit they were staged from.
- **A run says of each package what happened to it**: staged, already waiting, already public, or failed. A package that
  fails fails the run and stops only the packages that depend on it. The next run stages what is missing.
- **The release notes are made from the pull requests**, by `pnpm changelog`, when the tag is made. Nobody keeps a file: it
  was a second account of each change, and nearly every pull request conflicted on it.
- **Prerelease**: comment `/publish-dev` on a pull request. It stages every package at one dev version, each asking for
  the others at exactly that version, and needs the same approval.

What no check will tell you:

- A release half approved is half public: the approved package is installable beside the last version of the others.
  Approve in the order the run lists them, and all of them.
- When packages of one version were staged from different commits, because one was rejected and staged again, no tag is
  made. The run says so, and the tag is yours to make.
- A new package's first version is staged by a maintainer, by hand. npm's trust in the workflow is set on a package's own
  page, and there is none until then. Until it is set, every run fails on that package.

## Deployment

**Merging does not deploy; the release train does.** It moves the `production` branch to `main` on a schedule, and the
live domain follows that branch. The Vercel account has a daily limit on deployments, and batching is what stays
inside it. So `production` being behind `main` between trains is normal, and being days behind is a fault. The train
waits for `main`'s checks, but ignores those that only watch a deployment or record output: the check that the
site is current fails when it is stale, and only a train can fix that.

- **To deploy now**, run the Release Train workflow by hand. **For a trial copy**, push to `slot/1`, `slot/2` or
  `slot/3`, served at `p1`, `p2` and `p3`.
- **Storybook and the applied site are one deployment**: Storybook at `/`, the site under `/site/`. Links between them
  are root-relative, so one build is right on every domain.
- **Domains are declared in `rtkelly13/shared-utilities`**, and how to build is declared here, in `vercel.json`.
- **`cleanUrls` stays off**, in `vercel.json` and `serve.json`. Rewriting `/iframe.html` drops the query string, and
  Storybook then draws an empty page that looks like success.
- **Only files with a hash in their name are cached for good.** Storybook's own `sb-manager` and `sb-addons` have none.
- **A Vercel check can never be required.** Ordinary branches do not deploy, so it would never report.
- **A branch pushed without a `vercel.json` is deployed.** A workflow that pushes an orphan branch writes one that
  refuses.
