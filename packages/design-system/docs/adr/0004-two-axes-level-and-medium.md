---
status: accepted
---

# Two axes: a token varies by Level, or by Medium, and never by both

A 1080p video frame and a 16px page need different type scales, and that has nothing to do with which theme is chosen.

## Decision

**A token varies on exactly one of two axes, or on neither.**

| Axis | Chosen | Varies |
|---|---|---|
| **Level** | at runtime, by `data-theme` | colour, and only colour |
| **Medium** | at build time, by what is being made | geometry and time, and only those |

A Medium fixes the units and the clock. There are three: `web` (CSS pixels, wall clock), `video` (a fixed frame, frame
clock) and `graphic` (a fixed `viewBox`, no clock).

**Editors and terminals are not a Medium.** They own their geometry and their clock, and take only colour.

## Why not

- **Spacing and type as fields of a Level.** Every value would be written twice for two Levels that must agree, and video
  would still have nowhere to differ.
- **One set shared by everything.** Then a frame and a page share a type scale, which they cannot.
- **A table of Level by Medium.** A Level can be switched in a browser and a Medium cannot, so most of the cells could
  never be reached.
- **A Medium is just a target.** A target is a format. Several share a Medium, and one Medium has several formats.

## Consequences

- `theme.css` carries only the `web` Medium, and an attribute never selects a Medium.
- **Colours do not vary by Medium, but the contrast they must reach does.** A compressed frame reads worse than a browser.
- Radius is a token whose value is zero, not a reset that reaches into a consumer's page.
- This package never depends on a video renderer such as Remotion. A video pipeline is a consumer.
- One later exception: a reader's own settings override colour, contrast, motion, text size,
  density and the size of controls ([0018](./0018-accessibility-is-the-readers-choice.md)).
