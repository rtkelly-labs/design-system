# DESIGN-SYSTEM

## 🛑 Repository Conventions & Workflow Policy

These apply to the whole repository. They are not numbered on purpose: workflow comments and docs
cite "AGENTS.md rule *n*", and those numbers belong to the list in
[`packages/design-system/AGENTS.md`](./packages/design-system/AGENTS.md), which holds the full
policy.

- **Squash Merge Only**: All pull requests must be merged into `main` using **Squash and Merge** exclusively.
- **Delete Branch on Merge**: Feature branches must be automatically deleted immediately upon merge into `main`.
- **Linear History**: Maintain a strictly linear history. Rebase feature branches onto `main` before merging.
- **Direct Push Protection**: Direct pushes to `main` are blocked; PR mechanism required.
- **Local Temp & Worktree Directory**: All temporary files, databases, and worktrees go in `/temp/` (gitignored).
- **Local Task Notes**: Keep local task notes in the ignored `TODO.md`.
- **Auto-Merge Enabled**: PRs may enable auto-merge (squash) so they merge automatically once required checks pass.
- **Pinned Action SHAs**: All GitHub Actions workflows MUST use 40-character commit SHAs instead of mutable tags.
- **Script Language Policy**: Automation scripts in `scripts/` MUST use TypeScript or JavaScript (`.ts`, `.js`, `.mjs`) executed via Node/pnpm. Alien scripting runtimes (e.g., `.sh`/`.ps1` everywhere) are prohibited.
