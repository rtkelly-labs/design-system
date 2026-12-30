# ADR 0019 — In an architecture drawing, a dash means not confirmed and colour means state

**Status:** accepted, December 2026.

## The question

Five viewers in the estate draw architecture: rig's C4 pages and estate page, Diffra's report, a code graph and
`ServiceMap`. Between them a dashed line stood for an external system, part of a cycle, a type-only import, a removed link,
an implemented interface and a link back up the graph. Colour stood for the kind of element in one and for its state in the
others. A reader who learned one had to unlearn it for the next.

## The decision

1. **A dashed line means that nothing has confirmed the link.** It was inferred, or a person declared it and no tool could
   find it. Nothing else is dashed. An external system says so in words, a cycle takes the danger role and the word, and a
   removed link takes the removed role and its glyph.
2. **Colour means state.** Accent is the selection, `delta` is what changed, and `intent` is a finding. The kind of an element is a
   word on it and the weight of its border. A drawing with nothing selected and nothing wrong is almost without colour.

Both hold for lines and boxes in a drawing of a system. They do not cover a chart, where a dash may tell one series from
another.

## What follows

- `DependencyCircle` is the first component written to both rules. Its key names a dashed line only when it draws one.
- `ServiceMap` no longer dashes a link that goes back up the graph. It loops beneath the boxes and has an arrowhead, which
  already says it. Its focus ring is solid, for the same reason.
- rig's C4 pages, Diffra's report and the code graph are outside this repository and change when they next move onto these
  parts.

How to use them is the site's guide, `apps/site/src/app/docs/guides/architecture/page.mdx`.
