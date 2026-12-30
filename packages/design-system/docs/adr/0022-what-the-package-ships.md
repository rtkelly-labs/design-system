---
status: accepted
---

# What the package ships

## Decision

1. **ES modules only, one output file for each source file.** A bundler then drops what is not used, and there is no
   second build to keep in step.
2. **One JavaScript entry point.** There are no deep imports, so a file can move without breaking anyone.
3. **`'use client'` goes only on a module that needs it**, and everything else renders on the server.
4. **A runtime dependency must load as an ES module in plain Node.** Otherwise a server render fails for a consumer whose
   bundler does not repair it.
5. **The types and the sizes are evidence, not a gate.** They are published for each commit and compared by a tool such as
   Diffra. There is no 1.0 until that exists.
6. **Before 1.0 a minor may break.** There are no shims and no aliases, because every consumer is in the same estate and
   moves in the same change.

## Consequences

- From a server component, a function exported beside a client component is only a reference and cannot be called. Such a
  helper needs a module of its own.
- The stylesheet's `@source` line must stay. Tailwind skips `node_modules`, and without it a consumer gets no utilities.
