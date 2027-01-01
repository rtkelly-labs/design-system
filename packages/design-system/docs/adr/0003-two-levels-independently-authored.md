---
status: accepted
---

# Two Levels, each independently authored, neither derived from the other

## Decision

**There are exactly two Levels, `slate` and `sketch`. Each declares its own complete set of colours, and neither is
computed from the other.** They share hue angles, which is why they read as one brand, and share no values. What each
one looks like is in [`DESIGN.md`](../../../../DESIGN.md) §2.

## Why not

- **More Levels.** A system preference has two states, so a third is reached only by an explicit call. Four were tried,
  and nothing used the other two. Every Level is paid for in every group, check and generated file.
- **One derived by inversion.** Chalk on slate, inverted, is pale colour on white, which is neither. The hardest ground
  to read on is also a different one in each, so one transform cannot satisfy both.
- **One palette with a lightness for each Level.** A single lightness for a hue cannot serve both grounds: it gives
  either a washed-out dark palette or a light one outside the gamut.

## Consequences

- **Every hue is written twice.** That is the accepted cost.
- **They are not named for their polarity.** `polarity` is a declared property, so a third Level stays possible and the
  names are never wrong.
- **Code uses `Record<ThemeLevel, T>` and `assertNever`**, so a third Level is a compile error everywhere it matters.
- **A Level's name is public.** It is generated into selectors that consumers use.
