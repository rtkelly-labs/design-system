---
status: accepted
---

# Chart engines draw, and do nothing else

## Decision

**A chart engine works out geometry. It never owns focus, keys, popups or interaction**; those belong to the component
and to the one interaction library ([0021](./0021-one-interaction-library.md)). There may be more than one engine, each
with a bounded job:

- `d3-scale`, `d3-shape` and `d3-array` for composed charts: places, paths and arithmetic. They return numbers and strings,
  and this package draws every element, so none of their types or class names reaches a consumer.
- `@microcharts/react` for word-sized indicators that sit in a table cell or a card.

A new engine needs a reason why neither of these fits. Being smaller is not one.

A library of React components round d3 is not wanted: a chart draws its own elements, so all it uses of one is the d3
underneath.
