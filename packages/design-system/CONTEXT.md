# The vocabulary

What a word means in this repository, so that the code, the documents and a conversation use the same one. Why each thing
exists is in [`docs/adr/`](./docs/adr/).

## Colour

- **Level**: one complete set of colours, chosen at runtime by `data-theme`. Readers call it a theme. _Not_: mode, variant.
- **Polarity**: whether a Level is dark or light. A property of a Level, not its name.
- **Group**: a set of colours in a Level that answer one question, such as `surface` or `intent`.
- **Role**: a colour named for its job, such as `intent.danger`. What a component uses.
- **Hue**: a colour named for its appearance, such as `cyan`. Roles refer to it, and a component never does.
- **Ground**: what something is drawn on. **Ink**: what it is drawn with.
- **Contrast**: the ratio between an ink and its ground.
- **Separation**: how far apart two colours look, measured as OKLab ΔE. Two colours can both have good contrast and still
  look the same as each other.
- **Categorical scale**: an ordered list of colours of which the first N always differ from each other. What a chart of
  many series needs, and not the same as emphasis.

## Geometry, time and output

- **Medium**: the kind of surface a size or a duration is meant for: `web`, `video` or `graphic`. Chosen when building.
- **Step**: one size on the scale that controls share.
- **Target**: a format another tool reads, such as an editor theme. Not a Medium: a Target has a file format, a Medium has
  units and a clock.
- **Slot**: a named position. In a Target, one that must be filled, such as a terminal's sixteen colours. In a component,
  the public `data-slot` name of a part.
- **Declared**: written by hand, once. **Derived**: generated from what was declared, and never edited.

## Drawing

- **Weight**: `quiet` or `strong`, how loud something is drawn. A container declares it for what is inside.
- **Selection device**: how a chosen item is marked, by a fill or an edge.
- **Shape**: a page with its content taken out. **Outline**: that shape written as indented text.
- **Documentation figure**: a static visual that sits beside prose. **Interactive chart**: one inside an application.
- **Type set**: `page` for reading or `dense` for working in. It decides the size of every type role.

## Checking

- **Gate**: a check that fails the build. A rule that is not a gate is a convention.
- **Ratchet**: a gate whose limit may only go down.
- **Evidence**: what CI recorded so that two commits can be compared. Never a gate.
