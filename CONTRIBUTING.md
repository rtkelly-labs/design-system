# Contributing to design-system

Thank you for your interest in contributing to **design-system**! We welcome bug reports, feature suggestions, documentation improvements, and code contributions.

---

## Code of Conduct

All contributors and maintainers are expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md) in all interactions.

---

## Development Workflow

We follow a strict, modern GitHub workflow across our repositories:

1. **Fork or Branch**:
   - Create a feature or bugfix branch using clear naming:
     - `feat/<feature-name>`
     - `fix/<bug-description>`
     - `docs/<doc-update>`
     - `chore/<maintenance-task>`
   - The required `regression` check cannot run on a pull request from a fork. Open it all the same: once it has been
     reviewed, a maintainer pushes your branch to this repository, with your commits as they are, and merges it from
     there.

2. **Linear History & Rebase**:
   - We enforce a strictly linear history on `main`.
   - Before opening a PR or marking it ready for review, rebase your branch on latest `main`:
     ```bash
     git fetch origin
     git rebase origin/main
     ```
   - In a fork, `origin` is your copy. Use this repository instead:
     ```bash
     git remote add upstream https://github.com/umbound/design-system.git
     git fetch upstream
     git rebase upstream/main
     ```

3. **Code Quality & Testing**:
   - Ensure your code passes all local linting, type checks, and automated tests:
     ```bash
     pnpm install
     pnpm build
     pnpm lint
     pnpm typecheck
     pnpm test
     ```

4. **Pull Requests**:
   - Title it as a [conventional commit](https://www.conventionalcommits.org), such as `fix(menu): …`. CI checks this.
   - Fill out the PR template completely with linked issues and verification steps. The title and first paragraph are
     the changelog entry.
   - All pull requests are merged exclusively via **Squash and Merge**.

---

## Reporting Issues

- **Bug Reports**: Please use the [Bug Report](https://github.com/umbound/design-system/issues/new?template=bug_report.yml) form. Provide exact reproduction steps and system versions.
- **Feature Requests**: Please use the [Feature Request](https://github.com/umbound/design-system/issues/new?template=feature_request.yml) form.

Thank you for helping make design-system better!
