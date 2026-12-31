---
status: accepted
---

# The samples are a workspace package, and the site shows them from their source

This replaces [0013](./0013-samples-live-in-the-monorepo.md). There, the samples installed the package as a packed tarball
from outside the workspace. Nothing in the workspace could import them, so the site kept its own copies of five of their
apps, and the two drifted apart.

## Decision

1. **`apps/samples` is in the pnpm workspace and links to the package**, with one install and one lockfile for the whole
   repository.
2. **An app has one source, in `apps/samples`.** The site imports `calendar`, `editor`, `inbox`, `kanban` and `settings`
   from there. No copy is kept in the site, and no build step makes one.
3. **What a link cannot show is checked by packing the package.** `pnpm check:pack` compares the tarball with `files`,
   `exports` and `bin`, then installs it in an empty project and imports it.
4. **They must build before anything merges.** They are documentation, and the package is what breaks them.
5. **How they look is evidence, not a gate** ([0009](./0009-no-golden-images.md)).
6. **They are consumers, so the package's rules for its own components do not bind them.** They may use any library for a
   solved problem, including one with its own focus handling.
7. **Verdicts stay out of the repository.** They hold free-text reasons, and the repository is public.

## Consequences

- An app the site shows cannot use an `@/` import, because that is a different folder in each of the two.
- The samples no longer prove that a published version installs. The packed check covers the package's shape, and not the
  registry.
