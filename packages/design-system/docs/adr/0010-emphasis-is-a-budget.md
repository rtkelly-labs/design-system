---
status: accepted
---

# Emphasis is a budget: quiet by default, strong by opt-in

Builds on the weight mechanism of #509 (`Weight`, `data-weight`, the `strong:` and `quiet:`
variants) and on [`0007`](./0007-drawing-varies-by-level.md), which keeps how a mark is drawn on
the Level. Records the owner's decisions 10, 10b, 10c and 7 from the December 2026 theme review.

## Context

The brand's loudest device is the strong drawing: a 2px `border.strong` frame, a hard offset
shadow, a filled mark, upper-case display type in an accent. #509 gave every molecule a strong
drawing and a quiet one, and let a molecule declare which through `data-weight`. It left `strong`
as the default, so an element with no declaration drew the strong drawing.

That made every page heavy by default. The sample product pages, judged in the review, had every
card framed and shadowed, every button lifted, every table header upper-case in the primary accent
and every badge framed in ink. When everything is emphasised nothing is: the strong drawing only
reads as emphasis against a quiet page (`docs/edge-hierarchy.md` measured the same thing for edges).

This is a well-worn rule outside this repository. Refactoring UI's "emphasise by de-emphasising"
and its one-primary-action-per-view guidance, GOV.UK's single green button per page, and Primer's
and Carbon's distinction between primary and secondary actions all say that emphasis is relative
and is spent, not applied.

## Decision

**10, "present": sparing.** One method on every product: draw the page quietly and spend the strong
drawing on the few elements that earn it. Emphasis is a budget.

**Quiet is the default value everywhere.** No component draws strong unless asked. That includes
the primary `Button`, `Card`, and the status marks. The default is a single exported constant,
`DEFAULT_WEIGHT` in `lib/theme.ts`, and the `quiet:` variant matches whenever the nearest
`data-weight` is `quiet` **or there is none**: it is the exact complement of `strong:`. A bare page
renders nothing strong, and a unit test (`weight.test.tsx`) holds that.

**10c, "where": on the molecule.** A molecule declares `data-weight="strong"` and the atoms inside
follow it through `strong:`, which matches only when the nearest declaration is `strong`. An atom
writes `data-weight` only when it is given a weight, so an atom left alone follows the molecule it
sits in. The single exception is the action: a page's one primary action is often not inside any
molecule, so `Button` takes `weight="strong"` directly. It is the same attribute, written on the
button.

**10b, "bold": the set that may be strong.** The strong drawing is reserved for three things, each
by explicit opt-in:

| | Strong drawing | How it is asked for |
|---|---|---|
| **action** | the one primary action on the page keeps its frame and gains the offset shadow at rest | `<Button variant="primary" weight="strong">` |
| **status** | a warning or danger mark is framed in `border.strong` and gains the offset shadow | a strong molecule around it, or `data-weight="strong"` on a container |
| **card** | the one surface that needs attention (the item waiting on you) gets the strong frame and the offset shadow | `<Card weight="strong">` |

Everything else is quiet, including every other button.

**Table headers are never strong.** A table header is not upper-case, not bracketed and not in the
primary accent, at any weight. Putting the strong drawing on a header put it on every table, which
is the opposite of a budget.

**7, "warn": status is a ground, not an ink.** This is a colour treatment and is independent of
weight. A warning mark is drawn as a fill: on Sketch an amber highlighter ground with the ordinary
body ink on it; on Midnight the existing `intent.warning` as the ground with `text.inverse` on it.
Danger is drawn the same way (the `intent.danger` ground with its paired ink) so that neither reads
as lesser. The mark always carries its word. Success and info stay quiet: an ink, not a ground.
Two role groups carry it, `statusGround` and `statusInk`, keyed `warning` and `danger`, and
`check:contrast` measures each ink on its ground. A strong status mark adds the frame and the
offset shadow on top of the fill.

## Consequences

- **Breaking, pre-1.0.** Every page renders lighter on upgrade. A region written
  `data-weight="strong"` draws its atoms and class-drawn molecules strong again, but not the
  `Card`s inside it: each Card declares its own weight, quiet unless told, so the one card that
  needs attention is chosen card by card. No compatibility switch is offered.
- The `quiet:` utilities written in #509 now apply on a bare page, which is the point: the base
  class is the strong drawing's box, and `quiet:` takes its colour and shadow off. New components
  should prefer writing the quiet drawing as the base and the strong one behind `strong:`.
- **Amended (#529, December 2026): quiet frames are 1px.** The box is not kept across weights after
  all. A quiet frame is 1px `border.default`, like a quiet `Card`; strong restores 2px
  `border.strong` (4px for `AppShell`'s and the report headers' rules). A strong region grows by
  the difference, which the owner accepted: borders are used sparingly, and states keep their fill
  at every weight.
- A drawing set in inline styles cannot follow a variant. `NoteBlock`, `TLDR` and `Avatar` drew
  their shadow inline and now carry it as a `strong:` class. `Card` keeps its inline frame: it
  always declares its own weight, so it draws from its prop rather than from the variant.
- Floating layers (Tooltip, Select's list, Toast, ChartTooltip, a sticky TickerTape) keep their
  shadow. That shadow is elevation, not emphasis, and elevation is a separate decision.
- The budget is not yet counted. A per-story count of strong molecules in the edge census
  (`test:edges`) is the measurable form of "one or two per page" and is left for a later change.

## Alternatives considered

- **Keep strong the default and add `quiet` call by call.** This is what #509 shipped, and it made
  every new page heavy until someone remembered to quieten it. The default is what most pages get.
- **Decide weight on the application.** A theme-wide "quiet mode" would make every card equally
  quiet, and the one that needs attention could not stand out. Emphasis is relative within a page,
  so it is decided on the molecule.
- **Decide weight on every atom.** An atom does not know its context. A badge in a quiet list and
  the same badge in the card waiting on you should differ, and only the molecule knows which it is.
