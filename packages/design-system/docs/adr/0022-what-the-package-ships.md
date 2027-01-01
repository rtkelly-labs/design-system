---
status: accepted
---

# What a published package ships

## Decision

1. **ES modules only, one output file for each source file.** A bundler then drops what is not used, and there is no
   second build to keep in step.
2. **One JavaScript entry point for a package.** There are no deep imports, so a file can move without breaking anyone.
3. **`'use client'` goes only on a module that needs it**, and everything else renders on the server.
4. **A runtime dependency must load as an ES module in plain Node.** Otherwise a server render fails for a consumer whose
   bundler does not repair it.
5. **The types and the sizes are evidence, not a gate.** They are published for each commit and compared by a tool such as
   Diffra. There is no 1.0 until that exists.
6. **Before 1.0 a minor may break.** There are no shims and no aliases, because every consumer is in the same estate and
   moves in the same change.
7. **A package is published when it is a folder in `packages/` that is not private.** Nothing else lists them: the build,
   the version, the packed check and the release all ask that one question.
8. **Every published package is built, packed and released the same way.** One preset builds each, and a package's
   `tsup.config.ts` names only its entry points, its commands and the files it copies. One check packs each, and one
   workflow run stages them all. A package with a build of its own is a second set of rules for a consumer to learn.
9. **They share one version and are released together**, also a package nothing changed in. Nobody then works out which
   versions go together, and a dependency between two of them is always the version beside it.
10. **A package of components for one use is built beside the design system, and reaches it only through its entry
    point.** The design system is its peer. It exports one stylesheet, `./styles.css`, which holds the line that has
    Tailwind read that package and nothing else, and a consumer imports it after the design system's.

## Consequences

- From a server component, a function exported beside a client component is only a reference and cannot be called. Such a
  helper needs a module of its own.
- The stylesheet's `@source` line must stay. Tailwind skips `node_modules`, and without it a consumer gets no utilities.
  It names its own package only, so a package without a stylesheet of its own is drawn bare.
- What such a package needs from the design system has to be public there. A helper it would reach for is either exported
  for everyone or written again from what is.
- The design system's Storybook cannot import a package that depends on it, so those stories are in the samples'.
- A package with code that needs Node and a component beside it gives a browser the component alone, through the
  `browser` condition of its one entry. The report package is that one.
- A release of a package with no change in it is normal, and its notes are the other packages'.
- A dependency between two published packages is written `workspace:`, and a version is staged from the tarball pnpm packs,
  which has the version in its place. npm publishes the range as it is written, and nobody could install that.
- npm trusts the release workflow for each package separately, on that package's own page. A package npm has never seen
  has no page, so a maintainer stages its first version by hand.
