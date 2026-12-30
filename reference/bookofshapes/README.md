# Book of Shapes: for looking at only

The SVG patterns published at [bookofshapes.com](https://bookofshapes.com/) by **Nikolaj Sokolowski**, kept locally as
inspiration. The artwork is **not in this repository** and must never be: `svg/` is ignored, and
`pnpm check:reference-material` fails if any of it is committed.

## The licence

**There is none**, so all rights are reserved. A credit line does not give permission.

| | |
|---|---|
| **Fine** | Looking at them, and reading one to learn how an effect is made |
| **Fine** | Writing our own generator for a similar kind of pattern. A technique cannot be owned; an artwork can |
| **Ask first** | Shipping one, changed or not, or committing it anywhere public |
| **Never** | Republishing the set, or presenting any of it as ours |

To ask, write to `nikolaj@creasurf.net`, naming the patterns and where they would appear. Put the answer here. It
replaces everything above.

## The credit

Every pattern is Nikolaj Sokolowski's work. When one directly informs something we ship, say so beside it, with the title
and the page from `manifest.json`:

> Pattern *title* by Nikolaj Sokolowski, https://bookofshapes.com/patterns/slug/

## What is here

- `manifest.json`: every pattern, with its title, tags and source.
- `verdicts.json`: what we decided about each, and which of our generators draws that kind.
- `python3 fetch.py`: downloads the artwork. It is slow on purpose, and it must never call the site's `/api/`.
- `python3 contact_sheet.py`: makes a page for looking at them. It holds the artwork, so it is never deployed.
