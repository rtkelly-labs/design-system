---
status: accepted
---

# Generated backgrounds are drawn through a pen, still first, and played from a worker

The blog had 41 generated backgrounds. Each frame was an SVG string handed to `innerHTML`, which is what made
them slow. They were brought here and rebuilt, and 40 were kept.

## Decision

**A generator draws through a `Pen` and never names a colour.** It says how far along the background's ramp a mark is
and how strong. The pen owns the Roles. There are two:

1. **One writes SVG.** The still is in the page, coloured by `var()`, so it renders on a server, follows the Level
   and needs no script.
2. **One draws on a 2D context.** Asked to move, the same scene is played on a canvas laid over the still.

**The SVG is the reference** (owner, 2026-12). The same generator, seed, options and moment give the same SVG, and the
canvas has to match it: `pnpm test:backgrounds` compares the two for every background, through the loop, on both Levels
and at a ratio of 1 and 2. Each has its own use. The SVG is for stills, server rendering, no script, reduced motion,
export and social images; the canvas is for motion. Neither replaces the other.

**The canvas is drawn in a worker**, one for the page. Where a worker is refused the page runs the same code.

**What a page can afford is shared.** With a GPU, 30 frames a second and up to 2560×1440 pixels between every
background on the page. Without one, 20 and 1280×720.

**Behind text, a mark has a ceiling.** Text must clear its contrast against the strongest mark a word lands on. Fading
the picture until that mark passes loses the quiet ones, so strengths are compressed under a ceiling taken from the
palette. `legibility.test.ts` holds it.

**Each background has its own default brightness, for dark and for light.** It is measured from how far the marks stand
off the bare ground and how much of the ground they cover. `pnpm backgrounds:calibrate` writes it, from fixed seeds and moments, so it is repeatable.
`--impact` prints what another density or brightness would do. A default holds at any density: the loudest is 12% over
its target, and no more than 0.31% of a frame leaves `text.secondary` under 4.5:1.

**A pointer can stir any of them.** `fluid` floats the drawing on a small simulated liquid: Stam's stable fluids, which
cannot blow up at any time step, on a grid 72 cells wide. The flow moves what the generator draws, through a wrapper on
the pen, so no generator knows about it. A spring brings everything home, and then the canvas is the still again and
nothing is drawn. It runs on the same stage, at 60 frames a second with a GPU and 30 without, because something that
follows a hand shows its lag. Pressing open ground takes hold of
the drawing; pressing a control or words does what it always does. The default is broad, slight
and slow, chosen by eye to sit behind someone talking.

**A drawing can leave clear space for the words on it.** With `clearSpace`, whatever is marked `data-clear` is measured
on the page: large letters by their outlines, small text and controls as boxes. A pen then answers `room(x, y)`, how
far a place is from the words, and each generator asks it about whatever a reader would see as one thing. A tile, a
cube or a dot that does not fit is left out whole; one that travels shrinks as it comes near; a thick arc is
shortened and a tower stops lower. A line that runs on is cut at the edge. The generator decides because only it knows
what one thing is: by the time marks reach a pen, a cube is three faces in three different paths. Both pens take the
same shape, and `pnpm test:backgrounds` compares them with words in place and finds nothing drawn under them. The
server cannot measure text, so the still stays at backdrop strength until the canvas has measured it. A background the
stage cannot play keeps that still.

**Words stand in the liquid.** The flow stops at them, and nothing is carried further than a share of the room it has,
so nothing folds up against a letter or reaches it.

**A background that can be pulled is drawn past its edges**, by as far as anything can be carried. Pulling inwards used
to uncover bare ground. At the default that is 72 units a side, about a third more drawing. A higher `strength` or
`reach` costs more.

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

The table compares with the blog's own code, which is not in this repository, so it was run outside it and cannot be
repeated from here. `pnpm backgrounds:bench` can: it hands this repository's drawings to `innerHTML` the way the blog did.

An idle page measures about 10 on its own thread. `contour` and `iso-terrain` cost more in all than they did because
they draw more: real contours, and ground to the edges of the frame.

- **Canvas on the page's own thread was measured and rejected.** At a ratio of 2 with no GPU, putting an empty canvas
  on screen cost 7 ms a frame, more than the whole of the old renderer.
- **Merging every mark of a style into one path was measured and rejected.** Very long paths rasterise slowly:
  26 ms a frame against 14 for `truchet-arcs`. Only neighbouring marks of one style are merged.
- **Not measured: a real GPU, a phone, Firefox and Safari.** A GPU should make the canvas cheaper still, since the
  copying it saves is most of the cost here.

Eight `iso-terrain` at once at a ratio of 2 (`pnpm backgrounds:bench --tiles 8 --dpr 2`): 0% of the page's frames were
late, and 57% when the same drawings were handed to `innerHTML`.

## Consequences

- A generator with a name the worker does not know can be shown still but not played.
- A bundler has to follow `new Worker(new URL(…, import.meta.url))`. Vite, webpack 5 and Turbopack do.
- The same SVG on every machine is tested between Node and Chromium, which share an engine. Another engine may round the
  last digit of a sine differently, which could move a point by a tenth of a unit.
- After changing how one looks, run `pnpm backgrounds:calibrate`. It needs a browser, so CI does not check it.
- The review of each one is in [`generated-backgrounds.md`](../generated-backgrounds.md).
