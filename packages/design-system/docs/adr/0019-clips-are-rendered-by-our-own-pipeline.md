---
status: accepted
---

# Clips are rendered by our own pipeline

Number 0018 is taken by an open pull request.

## Decision

**Video and social images are made by stepping a React page frame by frame in Playwright and passing the pictures to
ffmpeg** (owner, December 2026). `apps/samples/scripts/posts.mjs` does it, and no video library is a dependency of the
package or the samples.

The package's part is to be drawable at any moment: components take the state to show as a prop, `GeneratedBackground`
takes `at`, and `backgroundSvg` writes a file.

## Why

- Real components, both themes and the token layer are used as they are. Nothing is ported.
- The countdown clip has a counter, scene changes, a camera move and a change of theme, and needed no engine.
- The same post gives the same file, byte for byte, in Chromium on one machine.
- There is no second licence to keep to.

## Considered

- **Remotion.** The best fit of the engines, because it renders React, and it has transitions, effects, a studio and
  sound. It is free for an individual and paid for a company of four or more, and several helpers marked MIT depend on
  the main package. Its effects must not be copied into this repository.
- **HyperFrames.** Apache-2.0, with the best written advice on motion, some of which is adapted in the `clip-motion`
  skill. It is built for HTML files, and React needs a bridge.
- **Motion Canvas and Revideo** draw their own objects, so no component could be used.

## Consequences

- Each effect is ours to write and keep.
- There is no sound, no timeline editor and no captions. Wanting those often is the reason to look at Remotion again, in a
  workspace of its own.
- Shaders over live HTML need Chromium 157 or later, and the repository pins one older than that.
