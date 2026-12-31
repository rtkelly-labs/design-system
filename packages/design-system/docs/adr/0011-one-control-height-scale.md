---
status: accepted
---

# Controls share one height scale, and a row shares one centre line

Controls were designed one at a time, so a button beside a field did not line up with it, and every application fixed
that differently.

## Decision

1. **Every inline control takes its height from one scale of tokens, `xs` to `lg`.** It is geometry, so it belongs to the
   Medium ([0004](./0004-two-axes-level-and-medium.md)). A step sets the inset, type size, line height and glyph too.
2. **A control is a fixed border-box height with its content centred.** Never vertical padding: padding, a line height and
   an edge are three numbers each control picks for itself.
3. **Every control offers every step, and defaults to its container's**, which is `md` where none is declared.

Who picks the step is [0012](./0012-the-container-owns-composition.md). How controls sit on a line is
[`DESIGN.md`](../../../../DESIGN.md) §6.

## Consequences

- `md` is below the 44px that a finger wants, so on a touch screen the scale is a step roomier. A reader can ask for 44px everywhere
  ([0018](./0018-accessibility-is-the-readers-choice.md)).
- Rows are measured in a browser: one height, one centre and one type size to a line. Rows known to be wrong are kept
  beside them and must be flagged, so the check cannot pass by measuring nothing.
- A new inline control is added to that check.
