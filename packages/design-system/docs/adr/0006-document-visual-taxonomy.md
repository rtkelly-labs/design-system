# ADR 0006 — Taxonomy for documentation visuals

## Status

Accepted

## Context

The design system has two kinds of visual module:

- responsive or interactive chart modules such as `BarChart`, `Sparkline`, and
  `BulletChart`, which own application-facing geometry and chart-engine
  integration;
- static documentation visuals adapted from mdxcn, which sit next to prose.
  Some use glyph cells, but several use CSS grid or flex layout.

Calling every documentation visual a `Graph` hides its data shape. Calling
every one `Ascii*` is also inaccurate: `ChangeSummary` and `BeforeAfter`, for
example, use CSS layout rather than character-cell geometry. The dashed
wrapper is presentation, not a chart.

The upstream catalogue also contains semantic documentation blocks such as
steps and terminal transcripts. Their names should describe their content.

## Decision

Name a renderer for its data and meaning. Make the frame optional and separate.

| Kind | Public naming | Examples | Contract |
| --- | --- | --- | --- |
| Wrapper | `FigureFrame` | One caption, border, and figure landmark around one or more renderers |
| Dated visual | `ActivityGrid`, `UptimeStrip`, `GanttChart` | Activity counts, service status, or dated work intervals |
| Relationship visual | `FlowDiagram`, `Timeline`, `TreeDiagram`, `CommitGraph` | Paths, ordered events, hierarchy, or history that branches and merges |
| Comparison visual | `ChangeSummary`, `BeforeAfter` | Signed changes or paired measurements |
| Specimen | `TypeSpecimen` | Every type role as it is drawn where the figure is placed |
| Measured comparison | `SwatchCompare`, `TokenTable`, `MetricStrip` | Colours, token values, or headline figures read side by side |
| Glossary | `TermGrid` | Terms with plain-language scales |
| Documentation block | `Steps`, `TerminalOutput`, `Decision` | A procedure, a command transcript, or a decision with options. `Decision` is a standalone block with its own frame, not a renderer |
| Application chart | `BarChart`, `Sparkline`, `BulletChart` | Responsive chart geometry and application interaction |

No component is named for its medium. `ActivityGrid` and `GanttChart` name their
data form without promising that their implementation always uses characters.

- **Amended (December 2026): the `Ascii*` prefix is gone.** It was reserved for a
  component whose contract is character cells, and `AsciiGauge` was the last one.
  It is `Gauge`: what it draws with is in its documentation, not its name.

Renderers do not create a `FigureFrame`. Authors can place one renderer alone
or group related renderers under one caption. `FigureFrame` supplies the only
outer border and figure landmark. The existing application charts do not
change.

## Consequences

- `ActivityGrid` can show commits, blog posts, or any dated count.
- A composed incident figure can combine `Timeline` and `UptimeStrip` without
  nested borders or repeated captions.
- Changing a renderer's visual medium later does not force a public rename.
- A future interactive chart with the same data needs a distinct name if its
  controls and behaviour differ.
