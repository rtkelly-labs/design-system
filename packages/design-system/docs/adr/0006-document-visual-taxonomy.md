---
status: accepted
---

# A documentation visual is named for its data, not for how it is drawn

## Decision

1. **A visual is named for what it shows**: `Timeline`, `ChangeSummary`, `ActivityGrid`. Not `Graph`, which hides what the
   data is, and not `Ascii*`, which names a way of drawing. `Ascii` is kept for a component whose public promise is
   character cells.
2. **The frame is separate and optional.** `FigureFrame` gives one border, one caption and one landmark to one or more
   visuals. A visual never draws its own, so related ones can share a frame without nesting borders.
3. **A documentation visual is not an application chart.** It sits beside prose, owns its data and a readable summary, and
   has no interaction. A chart such as `BarChart` owns responsive geometry and interaction.
4. **A block that is prose or a command**, such as `Steps` or `TerminalOutput`, is named for its content and is not a
   figure.

## Consequences

- How a visual is drawn can change without renaming it.
- An interactive chart of the same data needs a different name.
