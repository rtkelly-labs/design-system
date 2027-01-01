---
status: accepted
---

# A component may change how it draws by Level, never its geometry or its time

The two Levels are two drawings ([0003](./0003-two-levels-independently-authored.md)). Colour alone usually carries the
difference. It is not enough for a mark whose whole job is to be drawn, such as a loading mark.

## Decision

**A component may vary its drawing through the `slate:` and `sketch:` variants, and nothing else.**

| May vary by Level | May not |
|---|---|
| how a shape is filled: solid, hatched, outlined | its box, stroke widths and offsets |
| which edges are inked | its steps, period and easing |
| the colour Roles of its parts | its markup, accessible name, props and keys |

The unprefixed drawing is the default. This permits a variation and does not ask for one: a component that uses it says
why in its JSDoc.

## Why not

- **A prop, `variant="hatch"`.** The reader's theme decides how things are drawn, not the caller.
- **A token for the way of filling.** It would vary by Level and not be a colour, which
  [0004](./0004-two-axes-level-and-medium.md) rules out.
