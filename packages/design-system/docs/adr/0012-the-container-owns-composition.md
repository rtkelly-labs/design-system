---
status: accepted
---

# The container owns composition; a control's size is inherited and its prop is an override

Sits on [`0011`](./0011-one-control-height-scale.md), which gave every inline control one height
scale and said a row picks one step. This decides **who** picks it, and what else a row owns: the
gap between its items and the line they align on. It sits beside
[`0004`](./0004-two-axes-level-and-medium.md), [`0007`](./0007-drawing-varies-by-level.md),
[`0008`](./0008-application-shapes.md) and the weight rules in [`DESIGN.md`](../../../../DESIGN.md) §6, and is written to
change none of them.

## Context

0011 made the controls agree with each other, but left the agreement to every call site. A row is
still written by hand, `flex items-center gap-…`, and each control in it is told its size one by
one. The owner's samples show what that produces: the kanban filter row puts an `md` field beside two
`xs` buttons, the editor's title bar puts an `icon` (`sm`) square beside `xs` buttons, and a
`Modal` footer draws its own Close at `sm` while a caller's buttons beside it default to `md`. Each
control is right on its own; the row is wrong, because nothing owns the row.

The package does the same thing to itself. `grep -rlE` for a centred flex row with a gap finds
**41** files under `src/components`, using **seven** different gap values (`gap-1` to `gap-8`),
none tied to the size of what they space.

## Decision

**The container owns composition. A component stays context-free.**

1. **A control size is inherited from the nearest container that declares one.** Any element may
   declare `data-control-size="xs|sm|md|lg"` (`CONTROL_SIZE_ATTRIBUTE`); the composition
   primitives below write it from a `controlSize` prop. It sets the *current step*,
   `--ds-control-{height,inset,size,leading,glyph,gap}`, to that step's tokens, and a control given
   no `size` reads the current step through `h-control`, `px-control`, `text-control`,
   `size-control-glyph` and `gap-control`. `:root` declares `md`, so a control in no container is
   the `md` it was. **A control's own `size` prop is an override**, and wins.

2. **The mechanism is custom-property inheritance, not a variant.** Inheritance is nearest-wins by
   construction, at any depth, with no selector unrolling: `nearestVariant` exists for `data-weight`
   and `data-render` because those switch *classes*, and a selector cannot find a nearest ancestor.
   A size switches *values*, which is what custom properties already do. So there is no `xs:`
   variant and no depth limit. The current-step utilities are declared `@theme inline`, so the
   utility reads `--ds-control-height` where it is used; a plain `@theme` alias would resolve once on
   `:root` and inherit `md` everywhere (the trap `theme.css.test.ts` documents for Levels).

3. **Three primitives, all layout-only.**

   | Primitive | What it owns |
   |---|---|
   | `Inline` | a row: the gap (a step's gap, default the inherited step's), the alignment mode, wrapping, the control size |
   | `Stack` | a column: the gap between its children, the control size |
   | `Toolbar` | a row of two clusters, leading and trailing, that wraps the trailing cluster under the leading one on a narrow screen and keeps each line aligned |

   `FieldAction` sits beside them: not a container, but the item a `field` row needs (decision 5).

   None renders a frame, a ground, a shadow or a `data-weight`. None takes `role="toolbar"`:
   that role promises roving focus by arrow key (WAI-ARIA APG), which is a client component, a
   keyboard model (AGENTS rule 4: Base UI's `Toolbar`), and a conflict with text fields that own
   their arrow keys. `Toolbar` is a layout; a labelled one is a `group`. A focus-managed toolbar is
   a separate, later decision.

4. **Gaps are tied to control steps.** Each step of the scale gains a `gap`, on the Medium axis
   beside its height: `xs` 4px, `sm` 8px, `md` 12px, `lg` 16px on `web` (the step's inset less
   4px), and its own values on `video` and `graphic`, each on that Medium's spacing scale. A row's
   gap is its step's unless it says otherwise, and it can only say another step.

5. **Four alignment modes, named for what lines up.**

   | `align` | Lines up | For |
   |---|---|---|
   | `center` (default) | box centres | controls, and the marks beside them (`DESIGN.md` §6) |
   | `baseline` | first text baselines | a badge, a tag or a code chip inside running text |
   | `field` | controls, under labels above them | a stacked form row: tops aligned, so helper or error text under one field never moves the others; an item with no label (a submit button) goes in a `FieldAction` |
   | `start` / `end` / `stretch` | box edges | everything else; not for controls |

   **A container never works out a child's internal measurements. Where two things must line up, they
   share the same structure.** `field` first dropped an unlabelled item by one label line, worked out
   in a class name from the label's size, its leading and the frame's gap. That copied `FieldFrame`'s
   insides into `Inline`, and was wrong by a pixel as soon as the label's size changed. `FieldAction`
   draws the field's own frame with an empty label instead, so there is no number to keep in step.

6. **The touch step is a container's choice.** A surface a finger uses declares `controlSize="lg"`.
   The step is never switched by a media query: a viewport is not an input method, and a breakpoint
   that changes heights would make the geometry depend on the window, which the check could not hold.

## How it fits

- **Level (`data-theme`) and weight (`data-weight`).** Three attributes now flow down the tree and
  none reads another. A Level varies colour, a weight varies colour and shadow, a control size varies
  geometry. A composition primitive declares a size and nothing else, so it cannot imply a weight:
  a molecule still declares its own, and a `Toolbar` of quiet buttons is quiet.
- **Medium (0004).** The attribute selects a *step within the one Medium `theme.css` carries*,
  exactly as the `size` prop already does; every value it sets is a `var(--ds-control-<step>-*)` of
  the web Medium. No attribute selects a Medium.
- **Naming.** Not bare `data-size`: `size` already means five unrelated things (`Avatar`, `Spinner`,
  `NerdIcon`, `Glyph`, `Swatch`), and a mark must not follow a row's step (`DESIGN.md` §6). The
  attribute and the prop say `control`, the scale they select from. Nothing here says `quiet` or
  `strong`.
- **Shapes (0008).** A primitive renders no content, so it carries a `data-slot` and no
  `data-shape`. In shape mode it keeps its gap and alignment, which is the point: the shape of a row
  is its spacing.
- **Server components.** No React context. The primitives carry no `'use client'` and import only
  `recipe` and the control-step constants, so they add nothing to a server-rendered page's client
  graph (`check:import-graph`, and the client-boundary test, which fails a module marked client
  without needing it). `ButtonGroup` stays a client component for its hue rule; it takes
  `controlSize` too.
- **Tiers (#498).** The primitives pass #498's atom test to the letter (one element, no other system
  component), but they place rather than draw, and Atomic Design has no layout tier. Filed as atoms,
  marked doubtful; whether they get a tier of their own is the owner's.
- **CSS surface.** The attribute rules are custom-property declarations generated into `theme.css`
  by `build-tokens.mjs`, which `check:css` does not scan and `tokens:check` holds. No class rule is
  added to any stylesheet.
- **Gates a new component owes.** A root `data-slot` each (`inline`, `stack`, `toolbar`, with
  `toolbar-start` and `toolbar-end`; `api/slots.txt`), a co-located unit test, a JSDoc, a
  Foundations story page with three captioned samples, a row in the visual tables (rule 7) and a
  compendium plate. Shape outlines that pass through a migrated component gain the primitive's slot
  (`page-header > toolbar > toolbar-start > inline > [title]`).
- **Responsive.** A row wraps by default and each line keeps its alignment; a `Toolbar`'s trailing
  cluster wraps under its leading one and keeps to the end. A page header's icon and title are one
  cluster that never wraps apart.
- **Consumers.** Nothing moves for a page that declares no step: `:root` is `md`. The samples
  repository's kanban and editor rows are the motivating failures and migrate by declaring the
  step on the row and deleting per-control sizes; `apps/site` and the blog use the same
  components and need no change unless they want a step other than `md`. A dialog footer a
  consumer fills is now `sm`, which is the one visible change.

## How it is held

- **`Control rows`** gains rows declared through containers, and checks each against the *absolute*
  height of its declared step, so a silently broken inheritance (everything falling back to `md`,
  and still agreeing) fails. A nested row (`sm` inside `lg`) proves nearest-wins. It also gains
  page and panel headers, a dialog footer with a caller's buttons, form rows with helper and error
  text, controls in a table row, badges in running text (measured on real baselines), and a row
  wrapped at 390px, which must wrap and keep every line aligned. Each new kind has a flagged twin.
- **`src/controlInheritance.test.ts`** compiles the consumer's CSS with Tailwind: `h-control`
  and the other current-step utilities compile to `var(--ds-control-*)`, not to an alias resolved on
  `:root`. Writing it found that `min-w-control-*` had compiled to nothing (`min-w-*` reads
  `--min-width-*`); it now has its own keys.
- **`src/controlScale.test.tsx`** asserts an unsized control writes the current-step classes and
  no named step, and that `square` draws the current step's square.

- **`check:component-contract`** counts arithmetic in class names (`classCalc`) and selectors on a
  component's `data-slot` (`slotReach`), and fails if either rises.

## Consequences

- `Button`, `Input`, `Select`, `TimeRangePicker`, `FilterBar` and `Pagination` read the current step
  when given no size. Nothing moves on a page with no container. `Button` gains `square`, the icon
  square of the current step; the fixed icon sizes stay.
- Two things a `Button` still decides in script, from an explicit `size` only: its smaller hover
  lift (`shadow-hard-sm` at `xs`, `sm` and the icon squares) and its smaller pending spinner. An
  unsized button in an `xs` or `sm` container takes the `md` ones. Moving both onto the current
  step is a follow-up.
- `Modal`, `AlertDialog` and `Drawer` declare `sm` on their footer instead of on their own Close,
  so a caller's footer buttons are `sm` without being told (they were `md`, beside an `sm` default).
  `PageHeader`'s title line is a `Toolbar` with an `actions` slot; `AppShell`'s top bar,
  `EmptyState`'s actions, `ButtonGroup` and a beside-placed label take the step's gap.
- A bare control in a `field` row sits at the top, level with the labels. TypeScript cannot require
  the `FieldAction`; `Control rows` keeps the bare button as a flagged row.
- A label that wraps still pushes its own control down. Subgrid would fix that, but a row that wraps
  and fields inside width wrappers do not share grid rows, so it is not used.
- A portalled popup (a `Select` list, a `Menu`) is outside the container and keeps its own size.
  Popups are not on the line, so this is correct, not a gap.
- Not on the scale yet, and flagged where the check meets them: `Tabs` (a segmented strip beside
  buttons; on the scale since), in-cell `DataTable` controls, `Card`'s header strip (changed by #514; migrated after it
  lands).

## Alternatives considered

- **A theme token for the label offset** (`mt-field-label`). It moves the arithmetic out of the class
  name and into another file, and the copy still has to be kept in step.
- **React context.** Every control would become a client consumer of it, and a server component
  could not declare a size. It also cannot reach a consumer's own markup.
- **A variant per step (`xs:` … `lg:`), unrolled like `strong:`.** Four variants, each exact to a
  fixed depth, to do what inheritance does exactly and for free.
- **Fold this into 0011.** 0011 is the scale and can land alone; this is who picks a step and what a
  row owns. Separate, so #515 is not held for this design.
