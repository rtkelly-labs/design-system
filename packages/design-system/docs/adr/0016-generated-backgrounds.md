---
status: accepted
---

# Generated backgrounds are drawn through a pen, still first, and played from a worker

## Decision

1. **A generator draws through a `Pen` and never names a colour.** It says how far along a ramp a mark is and how strong,
   and the pen owns the Roles.
2. **The SVG is the reference.** The same seed, options and moment give the same SVG. It needs no script, follows the
   theme, and serves for stills, server rendering, reduced motion and export. A canvas plays the motion over it, and is
   tested to match it. Neither replaces the other.
3. **The canvas is drawn in a worker**, one for the page, so animation does not cost the page's own thread.
4. **What a page can afford is shared** between every background on it, and is less where there is no GPU.
5. **Text stays readable over the strongest mark a word can land on.** Strengths are compressed under a ceiling rather
   than the whole picture faded, which would lose the quiet marks. A test holds it.
6. **Each background's default brightness is measured, not chosen**, by `pnpm backgrounds:calibrate`.

## Why not

- **A canvas on the page's own thread.** Measured: showing an empty one cost more than the whole of the old renderer.
- **An SVG string for each frame.** It is what made the original ones slow.

## Consequences

- A generator the worker does not know can be shown still but not played.
- A consumer's bundler has to follow `new Worker(new URL(…, import.meta.url))`.
- Calibration needs a browser, so run it after changing how one looks: CI does not check it.
