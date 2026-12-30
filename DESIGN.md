# DESIGN.md — the manifesto, and the rules under it

**@rtkelly-labs/design-system** · the foundational visual language for rtkelly labs (`@rtkelly-labs`):
engineering tooling (`oxbow`, `rig`, `Diffra`), documentation portals (`docs.ryankelly.dev`),
technical publications (`ryankelly.dev`), terminal interfaces, and agent-generated presentation layers.

This file is the portable form of the brand. It is written for an autonomous coding agent or engineer arriving
with no context and asked to make something that looks like the rest of it. Everything here is
generated from or verified against `src/theme/levels.ts`, which is the only place a colour
originates — see [`docs/adr/0002`](./packages/design-system/docs/adr/0002-one-source-many-emitted-surfaces.md).

**This is the only place a design rule is written.** Everything else points here:

| | Its job |
|---|---|
| Storybook's landing page, the manifesto PDF, the docs site's overview | print §1, from this file |
| the tour (Storybook, and the front of the compendium) and the compendium's plates | show what the system looks like |
| [`docs/adr/`](./packages/design-system/docs/adr/) | records how it is built, never how it should look |
| the `design-taste` skill | how to judge a screen against these rules |
| the `check:*` scripts | hold the rules that can be measured |

A rule found anywhere else is a mistake: move it here and leave a link.

Paths in this file, such as `src/theme/levels.ts`, are inside [`packages/design-system/`](./packages/design-system).

Machine-readable form: [`tokens/palette.<level>.tokens.json`](./packages/design-system/tokens), Design Tokens Format
Module 2025.10, installable as `@rtkelly-labs/design-system/tokens/slate.tokens.json`.

---

## 1. The manifesto

**Chalk on slate, ink on paper.** The system is two drawing surfaces and the marks made on them. It
is for tools, documentation and writing, so a page is there to be read and worked in.

### Two surfaces, each drawn on its own terms

`slate` is drawn in coloured chalk. `sketch` is ink and pencil on warm paper. Neither is the other
one inverted: each has its own colours and its own way of filling a shape. A design is finished when
it has been seen on both.

### Edges are drawn

Corners are square and lines are hard. A shadow, where there is one, is an offset block beside the
element and never a blur under it. Movement goes in steps, the way a drawing is redrawn frame by
frame. It does not glide or fade.

### Emphasis is a budget

Quiet is the default. A heavy frame, an offset shadow, capitals, large mono and movement are the loud
marks, and each is spent rarely: one primary action and one title in capitals to a page, one live mark
to a region. When a page looks plain, make the one thing that matters louder and leave the rest alone.

### Capitals are signposts

Text appears as its author typed it. The system adds capitals in three places only:

1. **The page title**, once to a page. A title that is a name or somebody's own words, such as a
   repository or a pull request, stays as it was typed.
2. **A status**: one or two words from a fixed list, drawn small as a mark.
3. **A group label on a page you work in**, such as settings, a form or a dashboard. On a page you
   read, such as docs, an article or a report, it stays as typed.

If anything else does not stand out, change its size, weight, colour or spacing, never its case.

### Colour is a job

A component asks for `intent.danger` or `surface.raised`, never for red or grey. Emphasis and meaning
are different jobs, so an accent never stands in for a status. Contrast is measured on every build. If
the check fails, the colour is wrong.

### Say exactly what happens

Use plain words in sentence case. A button names what it does. A state is a word and a shape before it
is a colour, so it survives greyscale, print and a reader who cannot tell the hues apart.

### The design leads, and the reader can change it

The standard look is chosen for how it reads and feels. It is not toned down to suit every reader at
once.

Every page has accessibility settings beside the theme: colours, contrast and motion. Each is
designed and tested as carefully as the standard look, and the choice is remembered.

Some things are never left to a setting: text meets the contrast floor, everything works from a
keyboard and a screen reader, and colour is never the only sign of a state. If a reader's device
already asks for less motion or more contrast, the page follows it.

**What it is not.** Soft shadows, gradients, rounded cards, glass, Inter on white with an indigo
accent, emoji as section markers, or terminal marks on a page that is not a terminal. A design that
drifts toward any of those is wrong.

## 2. Two themes, not a light-and-dark pair

There are exactly two, and **neither is derived from the other** — see
[`docs/adr/0003`](./packages/design-system/docs/adr/0003-two-levels-independently-authored.md).

| Level | `data-theme` | Character |
|---|---|---|
| **Slate** | `slate` | Coloured chalk on slate `#1e2428`: one lightness band, so hue carries the meaning. The dark half of the pair. |
| **Sketch** | `sketch` | Warm paper `#f5f3ec`, near-black ink, blue-grey pencil, pen-coloured accents. Not the dark theme lightened; a different drawing. |

Print `LEVELS[level].label`, never the id. `slate` was called `midnight` up to 0.20.

The levels are deliberately **not** named `dark` and `light`. `slate` names a ground and
`sketch` names a surface and a way of drawing on it; neither is a synonym for its polarity. That
keeps `polarity` a real declared property rather than collapsing into the level name — which is
what keeps a third level cheap to add — and it means both the `dark:` and `light:` variants
survive alongside `slate:` and `sketch:`.

`sketch` is also the name `rtkelly13/blog` has used for its light theme since 2026-07-14, so the
consumer's existing `.sketch` rules keep their selector.

Chalk on slate, inverted, is pale colour on white, which is a third thing nobody wants. The two
themes also have opposite tightest grounds — dark's is its `raised` surface, light's is its
`sunken` — so no single transform produces one from the other.

**Each surface has its own hand.** On `slate` a shape is filled solid, as with the side of a stick of
chalk. On `sketch` an ink pen draws the edge that matters, a hard pencil draws construction lines and
hairlines, and a shape is filled by hatching: a solid block of colour on paper reads as the slate
drawing with the lights turned up. Lines are ruled on both, never wobbly. A component may change how
it fills or inks a shape from one Level to the other, and never its size, its timing or its
behaviour ([`docs/adr/0007`](./packages/design-system/docs/adr/0007-drawing-varies-by-level.md) has the mechanism).
The one picture that leads a front page is filled differently on `sketch` (§10).

## 3. Colour is addressed by job, never by appearance

The single most important rule. A component says `bg-surface-raised` or `text-intent-danger`.
It never says `cyan`. See [`docs/adr/0001`](./packages/design-system/docs/adr/0001-hues-declared-below-roles.md).

There are two vocabularies and they point one way:

```
Components  ──►  Roles  ──►  Hues
                        via accentHue / intentHue — declared, never inferred

Components  ──✗──►  Hues        a Hue in component code is a defect
```

The lookup is a real map in `levels.ts`, not a coincidence of shared hex. `check:contrast`
asserts every Role holds its declared Hue's value, so the two vocabularies cannot drift — and
a Role declared `neutral` (only `accent.quiet`) is checked to measurably *be* neutral rather
than skipped.

### Roles — what a component may address

| Group | Members | For |
|---|---|---|
| `surface` | `base` `raised` `sunken` `overlay` | grounds; see §5 |
| `text` | `primary` `secondary` `muted` `inverse` | ink |
| `border` | `strong` `default` `subtle` | edges |
| `accent` | `primary` `secondary` `tertiary` `quiet` | emphasis, carrying no meaning |
| `intent` | `info` `success` `warning` `danger` | meaning |
| `delta` | `added` `removed` `moved` | change, as a comparison reports it |
| `deltaGround` | `added` `removed` `hunk` | the grounds behind diff rows |
| `statusGround` | `warning` `danger` | the fill a warning or danger mark is drawn on |
| `statusInk` | `warning` `danger` | the word printed on that fill |
| `syntax` | `keyword` `string` `constant` `function` `type` `comment` `punctuation` | source code, by what each token is |
| `codeGround` | one colour | what code and terminals are drawn on; see §5 |

`accent` and `intent` are deliberately separate. Emphasis is not meaning: a red *accent* is a
visual choice, a red *intent* says something is wrong.

`delta` is separate from both. An added line is not a success and a removed one is not a
danger: whether a change is acceptable is a policy's decision, and a diff painted in `intent`
has made it for the reader. The groups may share a Hue (`delta.added` and `intent.success`
are both green, `delta.removed` and `intent.danger` both red) without sharing a meaning: the
Role a renderer asks for says which job the colour is doing.

The aliases are the same on every Level. `intent.info` is `accent.primary`, `delta.added` is
`intent.success` and `delta.removed` is `intent.danger`. `delta.moved` is `text.secondary`: a move is
neither good nor bad, so it has no hue and is told apart by its mark. No accent shares a colour with
`intent.success`, `intent.warning` or `intent.danger`, so an accent never reads as a status.

### Reader colours — a choice, never the default

The colours above are the standard ones, chosen for how they read. A reader who cannot tell
some of them apart picks a set in the page's settings: `red-green`, `blue-yellow` or `none`.
A set changes code and diffs, where colour does the telling apart, and with any set on, chart
lines take dashes. Statuses stay as they are, because each has a word and a shape. High contrast is a setting too: every
surface is pure white or black and lines are the ink, so a state shown only by a surface needs an
outline (`high-contrast:`). Do not tone
down a standard colour for a reader who has a set. See
[ADR 0018](./packages/design-system/docs/adr/0018-accessibility-is-the-readers-choice.md).

### Hues — what a Target addresses when it has no notion of jobs

A terminal has sixteen positions named by colour and no concept of a keyword. So a Hue
vocabulary is declared *underneath* the Roles, referenced by them, and **never addressed by a
component**.

| Hue | Slate | Slate bright | Sketch | Sketch bright | Angle | Note |
|---|---|---|---|---|---|---|
| `red` | `#ff8585` | `#ff939b` | `#bd0010` | `#8f002a` | 17° | Danger and ANSI red.
| `orange` | `#fe9b45` | `#ffba85` | `#974503` | `#6c3700` | 58° | The ANSI slot between red and yellow.
| `yellow` | `#dcb548` | `#ffeaab` | `#705a00` | `#534200` | 92° | Brand. Attention without alarm.
| `green` | `#68da78` | `#c0ffb8` | `#006b2e` | `#024f00` | 142° | Brand. Success and ANSI green.
| `teal` | `#34d399` | `#00f7ae` | `#006859` | `#004d34` | 163° | The cool half of green; ANSI has no slot for it.
| `cyan` | `#38c8e0` | `#88ebff` | `#006675` | `#004b56` | 212° | Brand, and the most-used hue in the estate.
| `blue` | `#47c5ff` | `#8cd7ff` | `#1450d7` | `#004e6d` | 233° | Information. A sky blue at 233 degrees by heritage rather than a true blue.
| `violet` | `#ca95fe` | `#ddd4ff` | `#7719b6` | `#5b0a8a` | 306° | Added by this work — no canonical violet existed. Fills ANSI magenta-adjacent space.
| `magenta` | `#ee92ea` | `#ff88fd` | `#a300ad` | `#7f0080` | 328° | ANSI magenta, which no Role previously reached.
| `pink` | `#ff8bbf` | `#ff8ebe` | `#b4006c` | `#8a0052` | 354° | Brand. Emphasis.
Ten is the **ceiling**, not a comfortable middle: the tightest pair already sits at ΔE 0.049,
and an eleventh candidate was dropped during derivation for landing 13° from the measured blue
at ΔE 0.024. Adding one means re-running the separation gate, not just extending the list.

The `bright` half fills ANSI's upper eight. It carries emphasis rather than body text, so it is
held to 4.5:1 where the base hues are held to 5.5:1.

### Fixed colours — the three that do not vary

| | | |
|---|---|---|
| `fixed.black` | `#000000` | when true black is meant — a print surface, an SVG fill |
| `fixed.white` | `#ffffff` | referenced by the light theme's `surface.raised` |
| `fixed.transparent` | — | the explicit absence of a ground |

**Do not use `--color-black` or `--color-white` for this.** This package no longer sets them. They
were aliases of `surface.base` and `text.primary`, so on `sketch` a token named black held warm
paper, and they were removed in 0.6.0.

## 4. Contrast is arithmetic, and it is a gate

Colour is the one axis with a machine-checkable definition of correct, so it is checked.
`pnpm check:contrast` audits **386 pairs — 193 per theme** on every build and fails CI, plus 24 selection devices and 36 Role→Hue agreement checks. The per-theme figure is the one to reason from: it is what a third theme would add.

| | Floor | Why |
|---|---|---|
| text, `accent`, `intent` | 4.5:1 | WCAG AA |
| **`palette`** | **5.5:1** | above AA on purpose — an editor draws selection, diff and find-match backgrounds *behind* the same tokens, and a palette solved to exactly 4.5 has no room left to tint the ground |
| `palette.bright` | 4.5:1 | emphasis, not body text |
| `border.strong`, `border.default` | 3:1 | non-text UI, WCAG 1.4.11: a frame, the outline of a control, a rule in a table or under a heading |
| `border.subtle` | 1.4:1 | a plain divider between two regions, and decorative hairlines — must be visible, not accessible |

**Separation is measured in OKLab ΔE, not luma.** Solving a set of hues to the same contrast
against one ground equalises their luma by construction: on `sketch` the ten sit within 1.22:1
of each other, so a luma test rates the entire palette as nearly the same. Minimum ΔE is 0.04.

## 5. Background hierarchy

Four grounds per theme, each answering a different question. Not decoration.

| | What sits on it |
|---|---|
| `surface.base` | the page itself |
| `surface.raised` | panels, cards, menus — above the page |
| `surface.sunken` | wells, inputs — recessed into it |
| `surface.overlay` | the modal scrim; the only value carrying alpha |

A code block has a ground of its own, `codeGround`: recessed on `slate`, where it is the
`sunken` slate, and a white sheet on `sketch`, where the pens read clearest. The prose around it
stays on the page. It is one rule everywhere: a code block, an editor, the lines of a diff and a
terminal all sit on `codeGround`, and what is around them takes the page.

Two things that are not obvious:

**Elevation is carried differently on each Level.** On `sketch` it is the shadow, not the
background: the `base → raised` step is ΔE 0.037, barely visible on its own, and a `6px 6px 0`
offset shadow with a 2px border does the work a subtle fill does in a soft design. On `slate`
it is the tone first: `raised` is visibly lighter than the page (1.20:1), and the offset shadow is
kept but is darker than the surface that casts it. A shadow is never lighter than what casts it;
`pnpm check:contrast` asserts that on both Levels. Do not widen `sketch`'s ramp or invent a fourth
surface.

**The light scrim inverts which ink applies.** `surface.overlay` composited over `sketch`'s page becomes a mid-grey, on which `text.primary` scores 2.3–2.5:1 and *fails*, while
`text.inverse` scores 5.4–5.9:1. So anything painted on `sketch`'s scrim uses `text.inverse` —
the opposite of `slate`. No gate can currently see this; it is tracked in #81.

### Selection is a fill or an edge, never a ground

A selected item is marked with an accent `fill` or a 4px accent `edge`. The surfaces exist to layer, so
they are close in lightness: a chosen tab marked `base` among `raised` siblings can be read on `slate`
and is invisible on `sketch`. Change the text as well (`text.muted` to `text.primary`, or
`text.inverse` on a fill), so the state is not only a colour. `pnpm check:contrast` holds every accent
fill and edge to 3:1 against `base` and `raised`.

## 6. Form

| | |
|---|---|
| **Radius** | Zero. Everywhere. Non-negotiable — it is the most recognisable single property. A *token* on the Medium axis, not a reset: `theme.css` redefines Tailwind's whole radius scale to it, so `rounded-lg` is square without this package reaching into your document. |
| **Shadows** | Only on what is strong or floating. Hard offsets, never blurred: `2px 2px 0`, `4px 4px 0`, `6px 6px 0`, in `--ds-shadow-color`. Per-role variants exist so a card can lift in its own accent without naming a hue. |
| **Borders** | A quiet frame is 1px `border.default`: cards, fields, tables, panels. The strong frame is 2px `border.strong`. Buttons keep 2px at every weight, because the edge is what says they can be pressed. Edges are drawn, not implied by a change of ground. |

### Weight: the budget for frames and shadows

The frame, the offset shadow and the filled mark are the **strong** drawing, and they read as
emphasis only while they are rare. When every card was framed and lifted, nothing stood out. So
**quiet is the default everywhere** (`DEFAULT_WEIGHT`): with no `data-weight` declared, nothing is
strong, the primary button and the status marks included.

Four things may be strong, each by explicit opt-in:

| | Strong drawing | How it is asked for |
|---|---|---|
| the page's **one primary action** | keeps its frame and gains the offset shadow at rest | `<Button variant="primary" weight="strong">` |
| a **warning or danger** mark | framed in `border.strong`, with the offset shadow | a strong molecule around it, or `data-weight="strong"` on a container |
| the **one card that needs attention** | the 2px `border.strong` frame and the offset shadow | `<Card weight="strong">` |
| the **one figure or procedure the page is about** | 2px lines in `border.strong`, the title in a bar, a solid reference, and each step in a box with a tick in what is done. No shadow | `weight="strong"` on `FigureFrame`, `DrawingSheet`, `IndexedSection` or `Steps` |

- **Weight belongs to the molecule.** It declares `data-weight="strong"` and the atoms inside follow it
  through the `strong:` variant, because a badge does not know whether its card is the one that
  matters. Each `Card` and `FigureFrame` declares its own weight, so a strong region does not make
  every card or figure in it strong. The sections of a strong `DrawingSheet` are part of it, and are strong.
- **A quiet figure never puts a box in a box.** It is a thin box with its title inside; inside
  something already framed (`data-framed`), it is a line. A strong one keeps its box anywhere.
- **There is no strong mode for an application.** If everything is louder, the one card that needs
  attention cannot stand out.
- **Table headers are never strong**: no capitals, no accent, at any weight. There is one on every table.
- **Warning and danger are a ground, not an ink.** The word is printed on a fill (`statusGround`,
  `statusInk`) at every weight, so neither reads as the lesser. Success and info stay an ink.
- **States keep their fill at every weight.** A selected tab or the current page tells the reader where
  they are, which is not emphasis.
- **A change of state keeps the size.** A card that turns strong or takes an accent is as large as it was,
  and its text stays where it was: the padding gives back what the frame takes. Status changes while someone
  is reading, and nothing beside it should move.
- **`Tag` and `Avatar` are always quiet.** There are many to a screen.
- **Floating layers keep their shadow** (tooltip, menu, toast). That is elevation, not emphasis.

### Icons

- **One set.** Every interface icon comes from Material Symbols, in its **Sharp** style at weight **400**:
  square corners, and a line of 1.5px on a 24px icon. Nothing else is imported, and no component draws its
  own. `src/icons/material.json` lists the ones that ship; add a line and run `pnpm icons:build`.
- **One weight, a few sizes.** With no `size` an icon is a quarter larger than the text it is in. On its
  own it is `sm` 16, `md` 20, `lg` 24, `xl` 32 or `2xl` 40. The line thickens with the icon, as letters
  do, so nothing sets a stroke width.
- **One meaning each.** `CloseIcon` closes or removes. `CheckIcon` is chosen, passed or done. `FailedIcon`,
  the solid octagon, is a thing that failed: it is the one solid status, so it is found first in a list.
  `HandIcon` is waiting on a person. `WarningIcon`, the triangle, is a warning and `ErrorIcon`, the circle,
  heads a message about danger.
- **Never typed.** `×`, `✓` and `>` are not icons. A character stays one where it is part of the text: the
  `▲` of a delta, a key on the keyboard, and what a figure draws in
  characters (`Gauge`, `TreeDiagram`, `UptimeStrip`, `ActivityGrid`, `Timeline`).
- **An icon beside words says nothing.** It is hidden from assistive technology. Give it a `label` only
  where no words say the same.

**Drawing one that Material does not have.** Look for it there first, under another name. If it is missing,
draw it with `drawIcon` in `src/icons/drawn.ts`, by hand or with an agent:

1. Write only the centre lines, on a 24px grid. The weight, the ends and the colour are given.
2. Whole numbers from 3 to 21. Straight lines at 0, 45 or 90 degrees. A curve is a whole circle, and only
   where the thing is round.
3. Draw the object, not a scene: about as many lines as its neighbours, and no two closer than 2px.
4. `iconProblems` measures 1 and 2, and a test holds every drawn icon to it. It cannot tell whether the
   icon looks like the thing, so look at it at 16px among the others, in the `Drawn here` story.

### Composing controls on a line

Controls that share a line share a height and a centre line. There is one control-height scale,
and every inline control takes a step of it — see
[`docs/adr/0011`](./packages/design-system/docs/adr/0011-one-control-height-scale.md).

| Step | Height | Type | Inset | Icon square |
|---|---|---|---|---|
| `xs` | 28px | 13px | 8px | `icon-xs` |
| `sm` | 32px | 14px | 12px | `icon` |
| `md` | 40px | 16px | 16px | `icon-touch` |
| `lg` | 48px | 18px | 20px | `icon-lg` |

- **A height is the border box.** The 2px edge is inside it, and the content is centred in it.
  Nothing is sized by vertical padding: padding, line height and border are three numbers a control
  picks for itself, and two controls only agree by coincidence.
- **`md` is every control's default**, so a `Button`, an `Input` and a `Select` given no size are
  one height. `Button`, `Input`, `Select` and `TimeRangePicker` take any step; `FilterBar` and
  `Pagination` take their container's.
- **A row picks one step.** Two steps on one line cannot align, and the check says so.
- **A label beside a control sits on its centre line** — `labelPlacement="beside"` on `Input` and
  `Select`. In a stacked form the label stays above, the row bottom-aligns, and the controls, being
  one height, share a centre anyway.
- **Marks keep their own size and centre on the line**: a `Badge`, a `Tag`, a `Checkbox` or a
  `Switch` beside controls is not stretched to their height.
- `md` is 40px, under WCAG 2.5.5's 44px. A surface a finger uses takes `lg` or `icon-lg`.

**The container owns the row, not the controls in it** — see
[`docs/adr/0012`](./packages/design-system/docs/adr/0012-the-container-owns-composition.md). Declare the step once, on
the row, and tell no control its size; a control's `size` is an override.

| Primitive | Owns | Reach for it for |
|---|---|---|
| `Inline` | a row: step, gap, alignment, wrapping | a filter row, a form row, marks in a sentence |
| `Stack` | a column: step, gap | a stacked form, a column of rows |
| `Toolbar` | leading and trailing clusters on one line, wrapping on a phone | a panel or page header, a row of actions |
| `FieldAction` | an empty label line above one unlabelled item | the submit button at the end of a form row |

- `controlSize` on a primitive (or `data-control-size` on any element) sets the step for
  everything inside, down to the nearest container that declares another.
- **Gaps are the step's**: `xs` 4px, `sm` 8px, `md` 12px, `lg` 16px. A row of `sm` controls is 8px
  apart unless it says another step.
- **Align on what lines up**: `center` for controls (the default), `baseline` for a badge or tag in
  running text, `field` for a form row whose labels sit above (an unlabelled submit goes in a
  `FieldAction`, and helper or error text never moves a neighbour).
- **A field on a line is given a width.** An `Input` or a `Select` fills what it is in, unless its
  label is beside it, so bare on a line it takes all of it. Put it in a box sized for its answer (`w-56`), or
  `min-w-0 flex-1` for the one that takes what is left.
- **A line that holds words may wrap.** `wrap={false}` is for marks and icon buttons.
- **A button says its action in about twenty characters.** Its height is fixed, so a second line is drawn
  over its edge. The detail goes beside it.
- **A container never works out a child's internal measurements.** Where two things must line up,
  they share the same structure, as `FieldAction` shares a field's.
- Layout only: a primitive draws no frame, ground, shadow or weight. The molecule still decides
  how loud it is.

`Foundations/Control Rows` renders every step in the rows controls most often share, on both
Levels, and the `Control rows` check measures each in a browser: one height, one centre, one type
size per line, to half a pixel.

## 7. Type

| Role | Stack |
|---|---|
| Display | Barlow → symbols → sans-serif |
| Body | Barlow → symbols → system sans |
| Mono | JetBrains Mono → symbols → Courier New |

The title of a front page has a face of its own (§10).

"Symbols" is the same pair of shipped faces in every stack: Symbols Nerd Font Mono (icons, the
private-use area) then DS Symbols (arrows, box drawing, blocks, geometric shapes, dingbats, `⌘`,
Greek; a subset of JetBrains Mono, OFL-1.1). Both are `unicode-range` bounded, so they draw only
what the text face lacks.

Fallback chains are load-bearing: when the web font has not loaded, the next entry decides the
metrics, and a different fallback reflows the page.

**No symbol reaches the operating system.** Barlow has no box drawing and Nerd Fonts' symbol set has
none either, so every tree branch, `✓` and `⌘` used to be drawn by whatever font the machine had —
Courier New on the CI runner, no glyph at all for `⌘` there. DS Symbols draws them now, cut from
JetBrains Mono at the same 600/1000 advance, so box drawing keeps the mono column width. In the mono
stack JetBrains Mono draws the ones it has itself, and DS Symbols the rest; a report embeds only the
latin cuts, so there DS Symbols draws all but `↑` and `↓`. `pnpm check:fonts` fails when a character rendered in `src/`
has no shipped glyph in any of the three stacks, and when a component writes a font stack of its
own instead of using one of the three, since that skips the symbol faces entirely. `--list` prints
the census.

**Code ligatures are on, except in print.** JetBrains Mono joins `!==`, `=>` and `<>` into one sign, as it does in an
editor. That is how the font works by default, so nothing turns it on. A joined sign keeps the width of its characters,
so columns hold, and text copied from a page is what was typed. The PDF viewers in Chrome, Edge and Firefox
copy other characters for a joined sign (`!==` came out as `=`), so the print block in `styles.css` turns them off. Where a reader has to see each
character on screen, set `font-variant-ligatures: no-contextual`.

**Inline code is part of its sentence.** The mono face and a light `surface.sunken` tint mark it: no border, no colour
of its own, at 0.9em and medium weight. A code block and `TerminalOutput` are the framed ones. In high contrast,
where there are no tints, it takes a thin outline.

### The type budget — where each face goes

Barlow does the reading and stays out of the way. Monospace is an aggressive face: at display size
and weight it is a strong mark, and at caption size it is the hardest text on the screen to read.
Dashboards are where this fails first, because they are mostly small, dense, scanned text.

| Face | Use it for | Never for |
|---|---|---|
| **Body** (Barlow) | Everything people read or scan: running text, labels, descriptions, table headers and cells, captions, notes, buttons, nav | — it is the default; reach for it first |
| **Display** (Barlow, bold) | Headings. Uppercase only at title scale | small labels, body copy |
| **Mono** (JetBrains Mono) | Large and bold: stat values, a hero label, step numbers. And real code, paths, hashes and commands, inline or in blocks | running text, captions, table cells, kickers, form controls, anything small and dense |

**No terminal marks.** Components do not draw `[ ]`, `>` or `//` round their own text. The marks
were the voice of a terminal, and on a page that is not one they read as a costume. A terminal is
something the system can be printed on (§3), not what it looks like. The components that draw a
terminal as their subject (`Terminal`) may.

**A character may carry information, never decoration.** A tree's branches and a
grid's shaded cells say something, so they stay. An edge or a rule says nothing, so it is a CSS
border: a `Divider` is a hairline in `border.subtle`, dashed on `sketch`.

When a design feels too plain, the fix is the form on the one element that earns it: `weight="strong"`
on that card, or a sunken well. It is not another mono label, and not a shadow on everything.

### Which kind of label it is

§1 says where capitals go. This says which text is which:

| Text | What it does | Example | Capitals |
|---|---|---|---|
| Page title | Names the page, once, large | `PageTitle`, a report's title | unless it is a name or somebody's own words |
| Status | Gives a state, from a fixed list | failed, needs you | always |
| Group label | Names the set of controls or links under it | Repository, Getting started | only on a page you work in |
| Field label | Names one control | Repository name | never |
| Line above a title | Says where you are | Actions & forms | never |
| Caption | Names a figure, a table or a block of code | Cache incident | never |
| Tag | A name somebody chose | `#api` | never |

Section headings, card and dialog titles, buttons, tabs, links, table headers and the site's own name are
not in the table, so they are as typed too: capitals destroy a name such as `media-transcoder`.

**Headings have four levels, and the number is the size, not the tag.** `type-heading-1` titles the page,
`type-heading-2` a section of it, `type-heading-3` a dialog, a panel or a large card, and
`type-heading-4` a small card, a note or a tier. Pick the tag from the page's outline, and the level from
where the heading sits.

**A page says once what it is for.** `data-type-set="dense"` is a page you work in, set on the
`IndexShell` round it; `page` is one you read, and the default. The group labels follow (`type-group`), so nobody decides
label by label.

**Type the word normally and let the component draw the capitals.** `<Badge>FAILED</Badge>` is a
mistake: some screen readers spell a typed capital out. `src/caps.test.ts` lists every use in a component
and which of the three it is.

### Geometry and time

**They are the second axis, and they are declared.** A Level varies colour and is
picked at runtime; a **Medium** varies geometry and time and is picked at build time by which
artifact is being emitted. There are three — `web` (CSS pixels, wall clock), `video` (a fixed
1920×1080 frame, frame clock) and `graphic` (a fixed `viewBox`, no time base) — and no token
varies on both axes. The package publishes only the web's: the other two are working numbers until
something is drawn with them.

`theme.css` carries exactly one, the web Medium: `--ds-space-*`, `--ds-type-*`,
`--ds-leading-*`, `--ds-weight-*`, `--ds-stroke-*`, `--ds-elev-*`, `--ds-radius-*`,
`--ds-duration-*`, `--ds-ease`, `--ds-layer-*`, `--ds-focus-*` and `--ds-control-*`. The prefixes deliberately
do not collide with the colour ones: `--ds-text-primary` is an ink, `--ds-type-body` is a size.

`video` is **not** the web scaled — its type steps are its own, and its motion is measured in
whole frames because a fractional frame lands a render mid-transition. See
[`docs/adr/0004`](./packages/design-system/docs/adr/0004-two-axes-level-and-medium.md).

**The contrast floor is Medium-keyed too**, which is the part most easily got wrong: colour
values do not vary by Medium, but the floors they must clear do. `pnpm check:contrast` defaults
to the web floors; `--medium=video` and `--medium=graphic` enforce the stricter 7:1 frame floors
and report **56 of 386 pairs below minimum**. That is deliberate, not a regression — no video or
graphic artifact is emitted yet, and only the `web` run gates CI. If palette values ever move,
those 56 are the number that moves first.

## 8. Motion

Motion is the form, moving. Every rule in §6 has a counterpart in time, and a motion that breaks
one reads as wrong in exactly the way a rounded corner does.

| The form says | So motion |
|---|---|
| Zero radius, nothing blurred | **Steps, it does not glide.** A loop advances in discrete steps, as a drawing is redrawn frame by frame. An eased or continuous loop is the soft shadow of time. |
| Edges are drawn, not implied | **The moving part is a drawn mark**: a filled cell, an inked side, a hatched quarter. Never a gradient sweep, a shimmer or a cross-fade. |
| Emphasis is a budget | **Motion is a budget: one live mark per region.** A group header, a working line, a pending button. Rows in it hold their first frame still, and their elapsed time is what moves. |
| Offsets sit beside, not under | **Motion moves the mark, never the layout.** An animated mark has a fixed box, and nothing beside it shifts by a pixel. |
| Two themes, each drawn on its own | **One clock, two drawings.** The box, the steps and the period belong to the Medium and are the same on both Levels. Only how a step is drawn belongs to the Level ([`docs/adr/0007`](./packages/design-system/docs/adr/0007-drawing-varies-by-level.md)). |
| Contrast is arithmetic | **Time is declared.** A period is a whole multiple of the Medium's `considered`, and a component takes `now` as a prop rather than reading the clock, so a story, a snapshot or a video frame is a function of its inputs. |

**The quadrant is the reference mark.** A square in `border.subtle` with one quarter drawn in
the accent, stepping clockwise round its four quarters, one step per `considered`, so a loop is
four of them. On `slate` the quarter is filled solid, in chalk. On `sketch` it is
hatched in pen with 45° section lines, over the square as a hard-pencil construction line. Same box, same
four steps, same clock.

**Reduced motion slows an indicator to a third of its speed and never stops it**, because a
spinner that has stopped is indistinguishable from a page that has hung. Motion that carries no
information is removed outright.

**Text is swapped, never animated.** A phase label is replaced. It does not type itself out,
shimmer or cross-fade.

**The other loops follow the same clock.** Indeterminate `Progress` marches: a cell a third
of the track wide, through the track's three cells, one per `considered`:
`[■  ] [ ■ ] [  ■]` (`ds-march`; a third of the speed under reduced motion, never stopped).
`Skeleton`, and `FreshnessIndicator`'s live dot, blink: lit for two `considered`, dimmed for two
(`ds-blink`; removed under reduced motion, because a placeholder's geometry
already says what is coming). `ds-spin`, `ds-pulse` and `ds-track`, the rotation and the two eased
loops these used to wear, no longer draw any component; their tokens stay only because `theme.css`
is a consumer contract.

**A tape of items holds, then replaces.** `TickerTape` shows one item for sixteen `considered`, then
swaps in the next. It is one live mark, so one to a page. Anything that advances on its own can be
paused by keyboard and by touch, not only by hovering, and starts paused under reduced motion.

## 9. Agent surfaces

What an agent is doing is a surface of its own across the estate: a run, its tool calls, the
sub-agents it started, the decisions it waits on. One vocabulary, so a run reads the same in
every view.

| Element | The question it answers |
|---|---|
| `TraceViewer`, with agent spans | Where did the time and the money go? |
| `ToolCall`, `ToolCallGroup` | What did it just call, and what came back? |
| `RunTree` | Who delegated to whom, and what is each branch costing? |
| `WorkingLine` | Is it still working, and on what? |
| `ContextBudget` | What is filling its context window? |
| A run board (an example, not a component) | What needs me, across every run? |

- **One run, one model, many views.** The span tree in `lib/trace.ts` holds model calls, tool
  calls, sub-agents and decisions, and every view above reads it. A view never keeps a second
  copy of the run.
- **State is a word and a shape before it is a colour.**

  | State | Mark | Bar | Word |
  |---|---|---|---|
  | running | the quadrant: live once per region, still elsewhere | hatched | `running` |
  | done | `CheckIcon`, a tick | solid `accent.primary` | `done` |
  | waiting on a person | `HandIcon`, a raised hand | outlined in `intent.warning` | `needs you` |
  | failed | `FailedIcon`, a solid octagon | solid `intent.danger` | `failed` |

- **The one emphasised count is the one that needs a person.** Totals are plain; how many runs
  need you is the number in `intent.warning`.
- **Time and money sit together**, `duration · cost`, in tabular figures. Mono only at stat
  scale, per §7.
- **Identifiers are mono, descriptions are Barlow.** A tool name or a model id is real code; the
  sentence saying what it did is prose.
- **A payload lives behind a disclosure, in a `surface.sunken` well**, capped with a plain
  "Show all (N lines)" and never faded out.
- **Bars are painted by outcome**, never by service or agent.
- **Parts of a whole have no colour role yet.** A context window needs categorical colours, and
  which ones is an open decision (#471). Until it is made, `ContextBudget` is not built.

## 10. Pages

How the parts go together on a screen. §6 covers the controls on one line.

### The first screen

A page is judged at **390 × 844**, because pages are reviewed on a phone. Above that fold it names three
things, in this order, and nothing competes with them:

1. **The subject**: its title and identity.
2. **Its state**: the one sentence a reader came for, such as whether it can merge. A headline in the
   intent role for that state, then the reason in plain words.
3. **Whether action is needed**: counts, worst first, in their status tones. `1 warn · 1 needs review · 2 pass`.

Everything else is below the fold and drawn quieter. **Fold what is fine**: passing checks and unchanged
rows collapse behind a `<details>` that says how many it holds. **Say a thing once.** An application
screen starts in the work: no hero, no welcome, and no sentence describing itself.

### A front page has its own rules

A front page introduces something: a landing page, or the way in to some documentation. A page people work
in or read is not one. It has three things that no other page has:

- **One large picture, in flat colour.** On `sketch` a picture is normally hatched. Across half a screen that
  is all lines, and nothing in it leads. So this one is filled, under an ink outline of 1.75px, with the
  first accent at full strength, the second at 55% and the third at 25%, because three dark inks side by
  side flatten. Where the title is cut out of the picture, all three are at full strength. So are they in a
  picture made of bars or lines, which has no outline: the ground between them keeps the inks apart, and
  light fades by thinning.
- **One light may glow, on `slate` only.** The ring of a horizon is the single thing in the system that is
  blurred. On `sketch` the ring of a front page is plain, or filled with its accent at 25%. The one on the
  blog and the desktop is a smaller drawing, and is hatched.
- **A title in the statement face**: Big Shoulders Display at 900, as large as its space allows, once to a
  page and for nothing else. The package does not ship it, so the page loads it, with the display stack
  behind it.

Everything else on it follows the rest of this file. Charts, marks and smaller drawings are still hatched,
and headings are still in Barlow.

### Composition

These are for new screens and for what you change. Some older ones do not follow them yet.

- **Density is high.** These pages are scanned and worked in. There is less space inside a group than
  between groups, everywhere on the screen. Space does not decorate. A `Stack` in a `Stack` is told its
  smaller gap: by default the two are equal, and the group is lost.
- **Boxes come last.** Try alignment and space, then a rule, then a ground (§5), and only then a frame.
  A box is for something that is picked up, opened or compared as a unit.
- **One frame deep.** Nothing framed goes inside a frame: not a `Card`, a boxed `StatCard`, a `MetadataGrid`,
  an `EmptyState` or a `grid` table. Draw the inner one `appearance="quiet"` where it has that, or group with
  space. If the inner frames are the point, drop the outer one. The one strong figure on a page keeps its
  box anywhere (§6).
- **Loudness follows importance.** Where you are is louder than how to get back. What needs a person is
  louder than a total.
- **One accent to a region.** It marks the region once, and a chart or a bar inside wears the same accent
  or none. Sections may differ. `intent` is exempt, because it is meaning.
- **The coloured bar is for one place**: over the section tabs of a page that has a big title and sections
  of its own. It is the strongest mark after the title. Never over a card, a table, a dialog or tabs
  inside a section.
- **One reading line.** A short list is one column. Use two only when both fill, or hold different things.
- **Tie far things together.** A value at the far end of a wide row needs a rule under the row, or to move
  closer.
- **Columns fit what they are in, not the window.** Allow about 18rem to each and ask the container:
  `@container` on the parent, `@xl:grid-cols-2` on the grid. A window's breakpoint says nothing about a pane.
- **Evidence gets the width.** Tables and diffs span their container, with tabular figures. Figures go in
  a `StatCard` or a dense grid, not a hero.

### Change is coloured by direction and sized by how much

A figure with a declared direction (`higher-is-better` or `lower-is-better`) is `intent.success` when it
moves that way and `intent.danger` when it moves against it. Below 2% it stays uncoloured and says
"within noise". At 10% or more it is bold, with a rule beside it. A change with no declared direction
keeps the `delta` roles. `DeltaValue` is the one implementation.

### A page declares its chrome

A permanent sidebar and top bar are two bands of navigation round the work, all day. `IndexShell` has
neither: the content comes first, and the menu is one press away.

- **`IndexShell` has no setting for its chrome.** Each `ShellPage` decides, by whether it has something to
  keep on screen. With no `context` the page has only a floating icon, and the title scrolls away with
  it. With `context` it has a bar holding the title, that context and the page's actions. Below desktop
  width there is always a bar. So a bar with nothing in it cannot be asked for.
- **A page gives `context` for what it is, not the state it is in.** A bar that appears when the first row
  is ticked moves every row under the pointer.
- **The pages gone between all day can wait under the bottom edge.** `dock` names three to five of them. With a mouse on
  a wide screen they rise when the pointer or Tab reaches the handle, and take the corner's place. The handle keeps
  the count of what needs acting on. By touch there is the corner.
- **The index is a list, or tiles.** `menu="launcher"` is a flat tile for each page, for some twenty at most. A
  bigger application, or one whose pages look alike as pictures, keeps the list.
- **A tile is as big as what it has to say.** An entry's `live` gives it a figure, which makes it large, or a few words,
  which make it wide. There is no setting for the size, so a big tile is never an empty one.
- **One tile is coloured, and it means one thing.** By default it is the most pressing thing there is, so with nothing to
  act on the launcher has no colour. `highlight="current"` gives it to the page you are on instead. The dock does the
  same. Icons keep the ink: a colour on them would say nothing.
- **The shell is quieter than the page.** Its lines are hairlines, its entries are body text, and colour is in a word or
  a line. Only what needs acting on is filled, or one tile. `data-weight="strong"` on it draws the lines heavier.
- **The control never moves**, and the index opens one way: the page slides aside and stays in view.
- **Colour is place.** Each group of destinations has one accent. The corner wears it, and it underlines the
  group's name, as wide as the word, with a hairline carrying on across the column. Intents are kept for
  what needs acting on.
- **The index presents every entry one way.** Entries carry facts, and the shell draws them.
- **The data decides the form of the index.** There is no setting for it, and no count that flips it: `items`
  in an entry make a section, `groups` in a section list its parts with the pages of one beside them, and a
  `preview` gives the list a panel that shows what an entry looks like. An index does not rearrange itself
  because a page was added.
- **By touch the pictures are on the entries.** On a phone or a touch screen there is no pointer to rest on a name and
  no room for a panel, so a list with previews is tiles, two or more to a row, each with its picture over its name.
- **A section is stepped into**, as deep as it goes, and never folded out in place: that moves the list under
  the reader. The index opens in the section you are in.
- **A list that goes on says so.** Where the index is longer than the window, a line at its end names the groups
  still below. A short list comes first: past about six entries, group them or make a section.
- **The keys are the same in every form.** Up and down walk a list, right goes further in, left comes back out.
- **The footer is for the application, the index for its pages.** Theme, density and who is signed in are
  not places. The shell shows them as a status bar with a mouse on a wide screen, and behind one
  control by touch or on a narrow one.
- **A page adds to the index from inside itself**, with a `ShellPanel`, so nothing has to be passed through
  the application.
- **Printing with the index closed prints the page alone.**

The cost is that navigation is one press further away than a sidebar, and a destination that needs
attention is not seen until the index is open. An application that must interrupt uses `Toast`.

## 11. Voice

Terse and technical. Sentence case, and plain section headings. Lowercase in code contexts. No
exclamation marks, no marketing adjectives, no "seamlessly" or "effortlessly". A control says exactly
what happens: `Publish`, then `Published`.

## 12. If you are an agent building something on this brand

Read §1, then the section for the thing you are drawing. Then:

1. **Take values from the token files, not from this prose**: `tokens/palette.<theme>.tokens.json`.
2. **Run `pnpm check:contrast`.** If it fails, change the colour.
3. **Look at the result on both themes**, at 390px and on a wide screen, with real content.
   `sketch` is the one that breaks. The `design-taste` skill says what to look for.

The mistakes made most often: a hue name in a component (§3), a page of mono labels or bracketed text
(§7), a frame or divider drawn out of characters (§7), a frame and a shadow on every card (§6), a spinner on every row (§8), and controls of three heights
on one line (§6).
