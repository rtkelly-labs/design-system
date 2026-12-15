---
status: proposed
---

# A page can be rendered as its shape, and its shape is data

Sits beside [`0007`](./0007-drawing-varies-by-level.md), which made `midnight:` and `sketch:` the way
a component varies its drawing by an ancestor's attribute. This adds a third variant of the same
kind, `shape:`, and the vocabulary for what it draws.

## Context

The visual suite asserts components pixel for pixel (`maxDiffPixels: 0`), which works because a
story's content is fixed. A whole page is not like that. A sample application, a product page, a
dashboard: their copy and their data change far more often than their structure, so a pixel
baseline of one changes with every edit to a label, and a reviewer re-baselining a page learns to
stop looking. What should be stable about a page — where its regions are, how many of each, how
far apart — is buried under what is not.

The same problem shows up for agents. An agent asked to build or change a page reasons in JSX,
hundreds of lines with the content inlined, and checks its work by looking at a screenshot. What it
needs to know is smaller than either: which parts the page is made of, how many of each, and in
what order. Nothing in the system says that in a form an agent can read, write or compare.

Half of the mechanism is already here. Every component part carries a `data-slot`, held by
`pnpm check:slots` and inventoried in `api/slots.txt`, so a page's DOM already names its own
structure. `Skeleton` already says what a placeholder in this system looks like: a sunken box with a
hard edge, shaped by what it stands in for rather than by a size.

## Decision

**A page has a shape: its structure with its content taken out. The system can render it, and can
read it back as text.**

1. **`data-render="shape"` on any ancestor renders the subtree as its shape.** It works through a
   generated `shape:` variant in `theme.css`, resolved by the nearest `data-render` the way
   `midnight:` is by the nearest `data-theme`, so `data-render="content"` inside a shaped page keeps
   a region real, and a shape inside that region is a shape again. A selector cannot find a nearest
   ancestor, so the variant is unrolled: it is exact through four nested `data-render` boundaries
   (shape > content > shape > content), and a fifth that re-enters shape draws as content. It is CSS and not React context because most components here are server
   components, which cannot read context, and because a variant reaches a consumer's own markup as
   well as the package's.

2. **A component marks the element that holds its content with `data-shape="<kind>"`, and styles
   it with `shapeClass(kind)`.** In shape mode that element draws as a placeholder of a fixed size
   for its kind, whatever it was given; outside shape mode the classes do nothing. The kinds are a
   closed list, `SHAPE_KINDS` — `label`, `title`, `phrase`, `figure`, `line`, `cell` — each sized in
   the element's own type (`10ch` of a label's mono, `14ch` of a title's display face; every kind
   but `cell` one line of its own line-height tall, so an empty element does not collapse) and never
   by its content. A table in shape mode lays out with fixed columns, so a column's width comes from
   how many there are, not from the longest value in it. Shape mode changes what is drawn, never
   where: the placeholder's edge is an outline, not a border, and nothing else moves.

3. **`captureShape(root)` reads the shape back as a tree** of every `data-slot` and `data-shape`
   in the subtree, with each one's box when the DOM has layout, and leaving out what is not
   rendered. **`formatShape(tree)` writes it as an outline**: indented text, one node a line, with
   runs of identical siblings counted (`table-row ×6`). The outline is the form an agent reads and
   writes and a reviewer diffs. With `{ geometry: true }` it writes every node's box instead.

4. **An application shape is a page archetype with its outline committed beside it.** The first is
   the record list — shell, navigation, page header, a strip of figures, a table — as
   `SaaS/RecordList`, with `stories/shapes/record-list.shape.txt`. A unit test renders it with two
   content sets that share a structure and nothing else, and requires both to produce the committed
   outline. The visual suite renders both as shapes and requires the two images to be identical,
   with no baseline involved. In PR evidence (ADR 0009) the shape story's render changes when the
   page's structure, spacing or tokens do and never when its copy does.

## Consequences

- **A page has two kinds of visual test, and they divide the work.** The shape — its outline, and
  its render in PR evidence — holds structure and is stable. What only real content can break — a long string, wrapping, overflow,
  an empty state — needs content fixtures chosen to be extreme, and there should be few of them.
  Shape mode hides exactly those bugs, so it never replaces them.
- **Every component that renders content owes a `data-shape`.** This change marks the ones the
  record list uses: `PageHeader`, `StatCard`, `Badge`, `Table` and `AppSidebarNav` (whose entries
  gain a `data-slot`, `app-sidebar-nav-item`, so the outline can count them). The rest are
  unmarked and draw their content in shape mode, which a shape test notices as a difference
  between two content sets. Extending the marking, and a gate that holds it as `check:slots`
  holds slots, are the follow-up.
- **The placeholder sizes are a contract.** Changing a kind's width changes every shape's render, so
  the widths are named in one place, `src/lib/shape.ts`, and changed deliberately.
- **A loading state falls out of it.** A page rendered as its shape is its own skeleton, laid out
  exactly where the content will land. Using it that way is not part of this decision, but nothing
  here stands in its way, and it would give the surfaces `docs/surface-readiness.md` lists as
  having no loading skeletons one each.
- **The samples build on this.** `apps/samples` holds whole product pages (in this monorepo since
  [`0013`](./0013-samples-live-in-the-monorepo.md); they began as the `design-system-samples`
  repository). Each one can be an instance of an archetype here, tested as content and as shape,
  and the archetype's committed outline is the contract between the package and the samples.

## Alternatives considered

- **Redact content with a stylesheet** (transparent text, grey boxes) and no per-component marking.
  Rejected: a redacted forty-character title is still forty characters wide, so the layout still
  moves with the copy, which is the problem.
- **A React context that components read to render a placeholder instead of their content.** It
  would let a component draw a richer placeholder, but it makes every component that renders
  content a client component, which `apps/site` exists to prevent, and it cannot reach a
  consumer's markup.
- **Screenshot sample pages with fixed fixture content.** The obvious approach, and the churn
  described in *Context* is what it produces. Fixtures make a page deterministic, not stable.
