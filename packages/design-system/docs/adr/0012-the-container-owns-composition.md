---
status: accepted
---

# The container owns composition; a control's size is inherited and its prop is an override

[0011](./0011-one-control-height-scale.md) gave controls one scale and left every call site to use it consistently. Each
control was then right on its own and the row was wrong, because nothing owned the row.

## Decision

1. **A control takes its size from the nearest container that declares one** with `data-control-size`. Its own `size` prop
   overrides it.
2. **This is done by inheriting custom properties**, not by a variant or React context. Inheritance is nearest-wins at any
   depth, works on the server, and reaches a consumer's own markup.
3. **Layout primitives own the gap, the alignment and the step**: `Inline` a row, `Stack` a column, `Toolbar` a leading and
   a trailing cluster. They draw no frame, ground, shadow or weight.
4. **A gap belongs to a step**, so a row of small controls is closer together.
5. **A container never works out a child's internal measurements.** Where two things must line up they share the same
   structure, as `FieldAction` shares a field's. A copied measurement is wrong as soon as the original changes.
6. **A media query never changes the step.** A window's width does not say whether a finger is being used, so the
   container declares it. What a step measures is the reader's to change
   ([0018](./0018-accessibility-is-the-readers-choice.md)), and a touch screen changes it for them.

## Consequences

- Size, weight and theme flow down the tree separately, and none reads another.
- `Toolbar` does not take `role="toolbar"`, which promises arrow-key movement it does not have.
- A popup is drawn outside its container and keeps its own size.
