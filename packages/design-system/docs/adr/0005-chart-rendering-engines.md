---
status: accepted
---

# Chart engines draw, and do nothing else

## Decision

**A chart engine works out geometry. It never owns focus, keys, popups or interaction**; those belong to the component
and to the one interaction library ([0021](./0021-one-interaction-library.md)). There may be more than one engine, each
with a bounded job:

- `@visx/*` for composed, responsive charts whose axes, grid and tooltip this package writes.
- `@microcharts/react` for word-sized indicators that sit in a table cell or a card.

A new engine needs a reason why neither of these fits. Being smaller is not one.
