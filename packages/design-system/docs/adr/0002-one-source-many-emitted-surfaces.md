---
status: accepted
---

# One source of colour decisions, many emitted surfaces

The root decision. These records are about how the system is built; how it looks is decided in
[`DESIGN.md`](../../../../DESIGN.md). Numbers are never reused, and 0010, 0014 and 0015 moved there.

The system is not a stylesheet. The same colour and type decisions have to arrive intact on websites, in video, in
graphics, and in developer themes for editors and terminals.

## Decision

**A colour is written exactly once, as a literal in the Levels module. Every other form is generated from it and checked
against it.** No website, video, graphic or editor theme holds a colour of its own.

## Why not

- **A palette for each surface.** It was tried: the blog had a second copy of the light palette, with nothing to say
  when it drifted.
- **Web first, ported by hand.** A stale port still renders and still looks deliberate.
- **A service that serves tokens at runtime.** A video, an npm package and an editor theme are all used offline.
- **JSON as the source.** In TypeScript a missing Level is a compile error. JSON is a good output and a poor source.

## Consequences

- **What is checked is the output**, not only the source. A generator can reproduce the wrong thing perfectly.
- **A target's detail never widens a Level.** An editor has hundreds of scopes; the map to our few syntax roles absorbs
  them.
- **Type, spacing and motion are included**, on an axis of their own ([0004](./0004-two-axes-level-and-medium.md)). A
  surface that has to invent its own type scale will invent its own colours next.
