---
status: accepted
---

# Layout follows the reading direction

## Decision

1. **A page is right to left when its `<html>` says `dir="rtl"`.** Layout, this package's own keys and its icons follow
   that attribute and nothing else. There is no direction prop on a component.
2. **Layout is written in logical terms**: `ps-`, `me-`, `border-s`, `text-start`, `start-0`, and in a stylesheet
   `margin-inline-start`. A physical utility names a side of the screen, and is on the wrong one right to left. A
   transform has no logical form, so a `translate-x-` or an `origin-left` has an `rtl:` beside it.
3. **A chart, code, a log and a diff stay left to right.** An axis and a programming language run one way in every
   language. Each pins `dir="ltr"` on what it draws, and inside that it is written in physical terms, because it means
   them. Its words are still a translation's ([0024](./0024-words-are-messages.md)): a sentence inside it has `dir="auto"`,
   and a label on a drawing `unicode-bidi: plaintext`, so each runs the way its own language does.
4. **A side of the screen is named only where it is meant in both directions**: the hard shadow, which falls down and to
   the right, and a press onto it.
5. **An arrow key means the way the text runs.** A handler reads its key through `lib/direction`, which takes the
   direction from the element. A pinned island reads the key as it is.
6. **The four icons that point along the line are mirrored**: the left and right arrows and chevrons. An icon that points
   at something on the screen, or shows an object, is not.
7. **`DirectionProvider` is ours, and is needed only right to left.** Base UI's widgets cannot read `dir`, so they are
   told. It wraps Base UI's provider and does not re-export it ([0021](./0021-one-interaction-library.md)).
8. **`rtl:` stops at a `dir="ltr"`.** Tailwind's own matches everything under a `dir="rtl"`, and so reaches into a pinned
   island.
9. **A figure keeps its own order.** On a right-to-left line a browser draws `+77` as `77+`, `94 ms` as `ms 94` and `⌘K` as
   `K⌘`. What holds a figure is a `<bdi>`, or has `dir="auto"`, so a unit in Arabic still reads right to left. A shortcut
   and a pair whose order is fixed have `dir="ltr"`. A figure inside a message is the translation's to place. An arrow
   written as a character is mirrored as an icon is.
10. **A name that says `left` or `right` in the public API keeps its name and means the start or the end**: a `Drawer`
   placed `left` opens from the edge reading starts at.

`pnpm check:direction` holds 2 to 5, and lists the files of 3 and the lines of 4.
