---
status: accepted
---

# Generated backgrounds are drawn through a pen, still first, and played from a worker

The blog had 41 generated backgrounds. Each frame was an SVG string handed to `innerHTML`, which is what made
them slow. They were brought here and rebuilt.

## Decision

**A generator draws through a `Pen` and never names a colour.** It says how far along the background's ramp a mark is
and how strong. The pen owns the Roles. There are two:

1. **One writes SVG.** The still is in the page, coloured by `var()`, so it renders on a server, follows the Level
   and needs no script.
2. **One draws on a 2D context.** Asked to move, the same scene is played on a canvas laid over the still.

**The canvas is drawn in a worker**, one for the page. Where a worker is refused the page runs the same code.

**What a page can afford is shared.** With a GPU, 30 frames a second and up to 2560×1440 pixels between every
background on the page. Without one, 20 and 1280×720.

**Behind text, a mark has a ceiling.** Text must clear its contrast against the strongest mark a word lands on. Fading
the picture until that mark passes loses the quiet ones, so strengths are compressed under a ceiling taken from the
palette. `legibility.test.ts` holds it.

**Each background has its own default brightness, for dark and for light.** It is measured from how far the marks stand
off the bare ground and how much of the ground they cover. `pnpm backgrounds:calibrate` writes it.

## Why, in numbers

Chromium on 4 cores with no GPU, 1280×720 at a device pixel ratio of 2, milliseconds for each second of animation.
Arithmetic, layout and raster are all in it: total CPU is counted over every browser process.

| | Page's thread, before | after | All CPU, before | after |
|---|---:|---:|---:|---:|
| `contour` | 30 | 10 | 174 | 190 |
| `flow-lines` | 107 | 9 | 249 | 174 |
| `truchet-arcs` | 64 | 12 | 306 | 199 |
| `ripple` | 101 | 9 | 198 | 149 |
| `void-field` | 98 | 12 | 215 | 191 |
| `iso-terrain` | 92 | 9 | 232 | 282 |
| `iso-blocks` | 61 | 8 | 215 | 199 |
| `ridgeline` | 55 | 9 | 232 | 108 |
| `resonance` | 71 | 8 | 332 | 216 |
| `weave` | 67 | 7 | 290 | 83 |
| `iso-terrain`, eight at 480×270 | 487 | 10 | 807 | 887 |
| `flow-lines`, eight at 480×270 | 632 | 12 | 924 | 290 |

An idle page measures about 10 on its own thread. `contour` and `iso-terrain` cost more in all than they did because
they draw more: real contours, and ground to the edges of the frame.

- **Canvas on the page's own thread was measured and rejected.** At a ratio of 2 with no GPU, putting an empty canvas
  on screen cost 7 ms a frame, more than the whole of the old renderer.
- **Merging every mark of a style into one path was measured and rejected.** Very long paths rasterise slowly:
  26 ms a frame against 14 for `truchet-arcs`. Only neighbouring marks of one style are merged.
- **Not measured: a real GPU, a phone, Firefox and Safari.** A GPU should make the canvas cheaper still, since the
  copying it saves is most of the cost here.

## Consequences

- A generator with a name the worker does not know can be shown still but not played.
- A bundler has to follow `new Worker(new URL(…, import.meta.url))`. Vite, webpack 5 and Turbopack do.
- After changing how one looks, run `pnpm backgrounds:calibrate`. It needs a browser, so CI does not check it.
- The review of each one is in [`generated-backgrounds.md`](../generated-backgrounds.md).
