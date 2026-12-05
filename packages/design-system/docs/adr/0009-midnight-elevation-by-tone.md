---
status: proposed
---

# On `midnight` a raised surface is lighter, and its shadow is darker than it

Amends one sentence of `DESIGN.md` §5 for one Level. Follows from
[`0003`](./0003-two-levels-independently-authored.md): the two Levels are two drawings, so a
rule that is right for one need not be the rule for the other.

## Context

`DESIGN.md` says elevation is carried by the shadow, not the background, and gives `sketch` as
the proof: its `base` to `raised` step is barely visible, and a hard offset shadow with a 2px
border does the work. That is correct on paper. The shadow is dark ink, which is what a shadow
is.

`midnight` copied the rule and inverted the colour. Its shadow is `#ffffff`, the same as its
text and its strong border. A shadow is the absence of light, so it has to be darker than what
casts it; a white offset behind a dark card reads as a second outline, and it is the brightest
line on the card. Meanwhile the surface step that could have carried depth is 1.08:1, too small
to see, and there is no room below a `#0a0a1a` page for a darker shadow to show.

Measured on the values proposed alongside this record: page `#12121f`, raised `#252531`
(1.23:1 against the page), shadow `#040408`.

## Decision

**On `midnight`, elevation is carried by tone first: `surface.raised` is visibly lighter than
`surface.base`. The offset shadow is kept, and it is darker than the surface that casts it.**

`sketch` does not change. Its elevation is still carried by the shadow, and its ramp is not
widened.

| | `sketch` | `midnight` |
|---|---|---|
| Carried by | the offset shadow and the frame | the lighter surface, then the frame |
| Shadow colour | dark ink | darker than the page |
| `base` to `raised` | barely visible, by design | at least 1.2:1 |

## Considered options

**Keep the white shadow.** The status quo. Rejected: it is an outline, not a shadow, and it is
louder than the content.

**Lighter surface, no shadow.** Depth by tone and frame alone. Rejected by the owner in favour
of keeping the offset shape, which is the system's signature, even where it is faint.

**A dark shadow on the existing page colour.** Rejected: against `#0a0a1a` a darker offset is
1.06:1 and cannot be seen. The lifted page colour is what makes room for it.

## Consequences

- `midnight`'s `shadow` stops being an alias of its ink and becomes a colour of its own.
- `DESIGN.md` §5 states the rule per Level.
- A new arithmetic gate asserts the direction on every Level: a shadow is darker than the
  raised surface, and on a dark Level `raised` clears a minimum step above `base`.
- Per-role shadow variants (a card lifting in its own accent) are unaffected: they are a
  deliberate accent, not elevation.
