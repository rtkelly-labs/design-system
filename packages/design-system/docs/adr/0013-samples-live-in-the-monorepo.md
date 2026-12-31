---
status: superseded
---

# The samples live in the monorepo, and install the package as a consumer would

Superseded by [0023](./0023-samples-are-a-workspace-package.md): the samples are now in the workspace and link to the package.

`apps/samples` holds whole product pages, a harness for judging variants of them blind, and a compendium that prints them.
In a repository of their own, a package change could be seen in them only after it had merged.

## Decision

1. **They install the package as a packed tarball, never a link.** A link skips the `files` list and brings a second React,
   which are the two ways a consumer breaks that nothing in the package can see.
2. **They are outside the pnpm workspace, with their own lockfile.** The tarball's hash changes with every package change,
   and inside the workspace it would be in every pull request.
3. **They must build before anything merges.** They are documentation, and the package is what breaks them.
4. **How they look is evidence, not a gate** ([0009](./0009-no-golden-images.md)).
5. **They are consumers, so the package's rules for its own components do not bind them.** They may use any library for a
   solved problem, including one with its own focus handling.
6. **Verdicts stay out of the repository.** They hold free-text reasons, and the repository is public.
