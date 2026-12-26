---
name: design-taste
description: >
  Judge and improve how a screen looks before calling it done. Activate when
  composing or restyling a page, panel, menu, dashboard or report with
  @rtkelly-labs/design-system, or when one looks busy, flat, disjointed or
  generic. Covers what to decide first, how to critique a rendered screen, and
  which common design advice this brand overrules.
metadata:
  type: core
  version: '1.0'
---

# Design taste

`design-system-usage` says which parts exist.
[`DESIGN.md`](https://github.com/rtkelly-labs/design-system/blob/main/packages/design-system/DESIGN.md)
says what the brand looks like. Both can be followed to the letter and still give a poor screen.
This is the part in between: what to put first, what to leave out, and how to
tell from the picture that it is right.

## Before building, write three lines

1. **The job.** What someone came to this screen to find out or do, in one sentence.
2. **The one loud thing.** What they should see first. Name exactly one.
3. **What it can lose.** Every other element, and the question it answers. No question, no element.

Start in the work: the list, the figures, the run. An application screen has no
hero, no welcome and no sentence describing itself.

## Compose

- **Loudness follows importance.** Size, weight, a colour fill and a heavy border are all volume. Where
  you are is louder than how to get back. What needs a person is louder than a total.
- **Capitals are a statement or a stamp.** The page's one large title, or a short fixed word such as a status or a
  column heading. Everything read, scanned or chosen is in sentence case, and so is the copy you type.
- **One coloured idea to a region.** A section's accent marks that section once. Anything inside it, a chart
  or a bar, wears the same accent or none. `intent` colours are exempt because they are meaning.
- **The coloured bar is for one place.** A bar in the accent, hatched on `sketch`, over a page's section tabs is the
  strongest mark there is after the title. Use it once on a page, only where the page has a big title and sections of
  its own, and on few pages of a product. Never over a card, a table, a dialog or tabs inside a section: plain tabs do.
- **Layout before boxes.** Try alignment and space, then a rule, then a ground, and only then a border.
  A box is for something that is picked up, opened or compared as a unit.
- **One reading line.** A short list is one column. Use two only when both fill, or when they are
  different things. Three items in two columns is a hole and a zigzag.
- **Tie far things together.** A value at the far end of a wide row needs a rule under the row, or to move closer.
- **Space says what belongs.** Less inside a group than between groups, everywhere on the screen.
- **Words are the interface.** Headings name what is there. If reading only headings, labels and numbers does not
  explain the screen, fix those before adding a description.

## Look, then fix the worst thing

Do not judge from the code. Render it with believable content and take pictures: both themes, a wide
window, and 412px and 360px. Then ask, in this order:

1. **Squint, or shrink it to a quarter.** Is the first thing you see the one you named?
2. **Is anything said twice?** Two marks for the same state, a heading repeated by its caption: remove one.
3. **Take something away.** A rule, a box, an icon, a colour. If nothing is lost, leave it out.
4. **Is there a hole or a crush?** An empty cell, a word to a line, a label touching its value.
5. **Try the awkward content.** The longest name, no items, one item, thirty items, a failure.
6. **Could it be any product?** If so the form is missing: an edge, an offset, the section's accent. Not more decoration.

Fix the worst answer, render again and compare the two pictures side by side. Stop when a round finds only
matters of preference. Report what you looked at and what you did not.

## Where this brand overrules common advice

Good general guidance is written for landing pages and soft interfaces. Here:

| Often advised | Here |
|---|---|
| One accent colour in total | One accent to a region. Sections may differ, and never borrow each other's |
| No thick borders | 2px edges are the form. Draw fewer of them, not thinner ones |
| Generous whitespace | Dense and scanned. Space separates groups, it does not decorate |
| A strong photograph as anchor | The anchor is the data, or type at display size |
| Two or three entrance animations | One live mark to a region, stepping. A panel may slide in once |
| Small mono or bracketed kickers | Barlow. Brackets at most twice to a page |

When this file and `DESIGN.md` disagree, `DESIGN.md` wins.

## Common mistakes

- **Wrong:** a filled bar for "Back" above a plain title. **Correct:** a quiet back link, and the title carries the accent.
- **Wrong:** answering "it looks plain" with badges, brackets or another card. **Correct:** make the one loud thing bigger.
- **Wrong:** answering "give it colour" by filling the whole panel. **Correct:** one strong mark in the accent, on the page's own ground.
- **Wrong:** approving a screen from its wide, light, well-filled picture. **Correct:** the 360px one and the empty one decide.

## Sources

Rewritten for this brand after reading OpenAI's `frontend-skill` (Apache-2.0, withdrawn from
`openai/skills` in April 2026) and `Leonxlnx/taste-skill` 2.6 (MIT). No text is copied from either.
