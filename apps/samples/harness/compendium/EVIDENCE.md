# Visual evidence: the record format

The review edition compares two renders of the same pages and says what changed and
why. It lives here so it can be evaluated on this repository's own PRs
(`node harness/cli.ts compendium-eval`, from `apps/samples`) before Diffra absorbs it. This file sets out the parts
Diffra would keep, and the parts that belong to this design system.

## The record

Every capture is a list of records, one per drawn element (`inventory.ts`):

| Field | Meaning | Generic? |
|---|---|---|
| `p` | Identity: a stable key, the same element on both sides. Here a path from `<body>` by tag, `data-slot` and position. | The key is generic; how it is made is a **matcher**. |
| `l` | A human label. | Generic. |
| `r` | The visible box, `[x, y, w, h]` in CSS px, clipped to scrollers and, on a viewport plate, to the viewport. | Generic: it is how a change becomes area. |
| `s` | Typed fields to compare: border, shadow, ground, text colour, weight, case, size. | The field set is a **schema**; each field has a **comparator**. |
| `f` | Flags for the analysis layers: strong, framed, shadow, upper case, off-token. | The layer names belong to the design system. |
| `c` | Grouping: the nearest `data-slot`, mapped to its component by the package's `api/slots.txt`. | A **grouping dimension**. |
| `t` | Attribution: for each colour field, the tokens that produce it in the element's own Level scope. | A **cause resolver**. |

Paths nest (`a>b`), so a parent link comes free from the key. Pixels are a second,
independent record: a lossless PNG per view (`review/pixels/`).

## What a diff engine needs from a domain

`diff.ts` is generic over these five things. Everything design-system specific sits
in one of them:

1. **Matcher**: how two records are the same element. Here, an equal path.
2. **Comparators**: per field, equal or not, and how to show the change. Shadows
   compare as drawn (`drawnShadow`), so an invisible layer is no change.
3. **Suppression**: changes that are consequences, not causes. A container that only
   resized because something inside it changed is reflow (`moved`), and counts zero.
4. **Footprint**: the area a change claims. A border change claims the frame, a
   ground or text change the box, a resize the strip it grew by.
5. **Grouping and causes**: how changes collapse into the few things a reviewer
   reads. A colour drawn on both sides with token roles is classified as:
   - `value`: the same token renders differently (a theme change);
   - `switch`: the element uses another token (a component change);
   - `off-token`: a solid colour no token produces;
   - `derived`: a translucent mix that matches no token.
   Changes group by token, so one token changing is one line however many colours
   and elements show it.

A React tree, an accessibility tree or a PDF's text runs would plug in the same way:
records with a key, a box and typed fields, plus those five functions.

## What the pixels are for

Elements explain; pixels check. Each view carries four pixel measures (YIQ 0.2,
which is Playwright's; YIQ 0.1, which is odiff's; ΔE76; ΔE2000) and `outside`: the
share of changed pixels in no element box. A high `outside` means the inventory is
blind there (an SVG chart, a canvas). A view with no pixel capture on a side is
"not compared", never zero, and the page says so.

## Coverage

`buildReviewData` returns `coverage` per pair: views compared, views on one side
only (added or removed), views that failed to capture, and views without pixels.
`schemaVersion` 2 marks captures with components and token roles, 3 with mixes and
alphas decomposed. The evaluation captures an older run again rather than scoring
it with stale causes.
