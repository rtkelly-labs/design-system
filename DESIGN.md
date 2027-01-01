# DESIGN.md — the manifesto, and the rules under it

**@rtkelly-labs/design-system** · the foundational visual language for rtkelly labs (`@umbound`):
engineering tooling (`oxbow`, `rig`, `Diffra`), documentation portals (`docs.ryankelly.dev`),
technical publications (`ryankelly.dev`), terminal interfaces, and agent-generated presentation layers.

This file is the portable form of the brand, written for a person or an agent arriving with no context and asked to
make something that looks like the rest. It holds decisions, not values: colours, sizes and counts are in
`src/theme/`, the only place they are written, and in the token files generated from it.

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

The values, in the Design Tokens format: [`tokens/`](./packages/design-system/tokens), installable as
`@rtkelly-labs/design-system/tokens/slate.tokens.json`.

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

Every page has accessibility settings beside the theme: colours, contrast, motion, text, density and targets. Each is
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
| **Slate** | `slate` | Coloured chalk on slate: one lightness band, so hue carries the meaning. The dark one. |
| **Sketch** | `sketch` | Warm paper, near-black ink, blue-grey pencil, pen-coloured accents. Not the dark theme lightened; a different drawing. |

They are named for what they are, not `dark` and `light`, so a third could be added without either name becoming wrong.
Which of them is dark is a declared property, `polarity`.

Neither can be worked out from the other. Chalk on slate, inverted, is pale colour on white, which is a third thing
nobody wants, and the ground that is hardest to read on is a different one in each.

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

The lookup is declared, and `check:contrast` asserts that every Role holds its Hue's value, so the two cannot drift.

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

Ten Hues, each with a bright half that fills ANSI's upper eight, are **the ceiling**. The closest pair is already near the
limit at which two colours can be told apart. Adding one means solving the whole set again, not extending a list.

### Fixed colours

`fixed.black` is for when true black is meant, such as a print surface or an SVG fill. `fixed.white` is true white, and
`fixed.transparent` is the explicit absence of a ground. They are the same on both themes, so never use one as a
surface or an ink.

## 4. Contrast is arithmetic, and it is a gate

Colour has a definition of correct that a machine can check, so it is checked: `pnpm check:contrast` measures every
pair, on both themes and under every reader setting, and fails the build.

| | Floor | Why |
|---|---|---|
| text, `accent`, `intent` | 4.5:1 | WCAG AA |
| **`palette`** | **5.5:1** | above AA on purpose — an editor draws selection, diff and find-match backgrounds *behind* the same tokens, and a palette solved to exactly 4.5 has no room left to tint the ground |
| `palette.bright` | 4.5:1 | emphasis, not body text |
| `border.strong`, `border.default` | 3:1 | non-text UI, WCAG 1.4.11: a frame, the outline of a control, a rule in a table or under a heading |
| `border.subtle` | 1.4:1 | a plain divider between two regions, and decorative hairlines — must be visible, not accessible |

A projected or compressed frame reads worse than a browser, so `video` and `graphic` have stricter floors.

**Whether two colours can be told apart is measured in OKLab ΔE, not luma.** Colours solved to the same contrast on one
ground have nearly the same luma by construction, so luma would rate a whole palette as one colour.

## 5. Background hierarchy

Four grounds per theme, each answering a different question. Not decoration.

| | What sits on it |
|---|---|
| `surface.base` | the page itself, and the data on it: cards, tables, logs, charts, code and figures |
| `surface.raised` | what is above the page or marks part of a panel: menus and popovers, a panel's header and toolbar, the row under the pointer |
| `surface.sunken` | wells, inputs — recessed into it |
| `surface.overlay` | the modal scrim; the only value carrying alpha |

A code block has a ground of its own, `codeGround`: recessed on `slate`, where it is the
`sunken` slate, and a white sheet on `sketch`, where the pens read clearest. The prose around it
stays on the page. It is one rule everywhere: a code block, an editor, the lines of a diff and a
terminal all sit on `codeGround`, and what is around them takes the page.

**A panel of data is flat.** Its frame says where it ends, so its ground is the page's. That leaves `raised` to
mean something inside it: a header, a hovered row, a selected row. A raised panel would hide all three.

Two things that are not obvious:

**Elevation is carried differently on each theme.** On `sketch` the shadow carries it, because the step in tone from
`base` to `raised` is barely visible. On `slate` the tone carries it, and the shadow is darker than the surface that
casts it. A shadow is never lighter than what casts it. Do not widen `sketch`'s ramp or invent a fourth surface.

**The light scrim inverts which ink applies.** `surface.overlay` over `sketch`'s page becomes a mid-grey on which
`text.primary` fails, so anything painted on it uses `text.inverse`, the opposite of `slate`. No gate sees this.

### Selection is a fill or an edge, never a ground

A selected item is marked with an accent `fill` or a 4px accent `edge`. The surfaces exist to layer, so
they are close in lightness: a chosen tab marked `base` among `raised` siblings can be read on `slate`
and is invisible on `sketch`. Change the text as well (`text.muted` to `text.primary`, or
`text.inverse` on a fill), so the state is not only a colour. `pnpm check:contrast` holds every accent
fill and edge to 3:1 against `base` and `raised`.

A pressed control (a filter, a segment, a chip being edited) takes the fill. A selected row takes the edge,
and a `raised` ground with it, the same ground a hovered row has.

## 6. Form

| | |
|---|---|
| **Radius** | Zero. Everywhere. Non-negotiable: it is the most recognisable single property. |
| **Shadows** | Only on what is strong or floating. Hard offsets, never blurred. |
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
- **An alert has one badge**, for how bad it is and how live it is (`SeverityBadge` with `state`). The colour is
  the severity. It is filled while firing, has a coloured edge while pending, and is plain after that. A bell, a
  clock and a tick say firing, pending and resolved without the colour.
- **States keep their fill at every weight.** A selected tab or the current page tells the reader where
  they are, which is not emphasis.
- **A change of state keeps the size.** A card that turns strong or takes an accent is as large as it was,
  and its text stays where it was: the padding gives back what the frame takes. Status changes while someone
  is reading, and nothing beside it should move.
- **`Tag` and `Avatar` are always quiet.** There are many to a screen.
- **Floating layers keep their shadow** (tooltip, menu, toast). That is elevation, not emphasis.

### Icons

- **One set.** Every interface icon comes from Material Symbols, in its **Sharp** style at weight **400**. Nothing else is
  imported, and no component draws its own. To add one, add a line to `src/icons/material.json` and run
  `pnpm icons:build`.
- **One weight, a few sizes.** With no `size` an icon is a little larger than the text it is in. The line thickens with
  the icon, as letters do, so nothing sets a stroke width.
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

Controls that share a line share a height and a centre line. There is one scale, `xs` to `lg`, and every inline control
takes a step of it ([ADR 0011](./packages/design-system/docs/adr/0011-one-control-height-scale.md)). `md` is the
default.

- **A height is the border box**, with the content centred in it. Nothing is sized by vertical padding, or two controls
  agree only by coincidence.
- **A row picks one step.** Two steps on one line cannot align, and the check says so.
- **A label beside a control sits on its centre line** — `labelPlacement="beside"` on `Input` and
  `Select`. In a stacked form the label stays above, the row bottom-aligns, and the controls, being
  one height, share a centre anyway.
- **Marks keep their own size and centre on the line**: a `Badge`, a `Tag`, a `Checkbox` or a
  `Switch` beside controls is not stretched to their height.
- **The reader's density moves the whole scale by one step.** They choose for the whole site or for one page, and until
  they do it is the site's own, or roomy on a touch screen. So pick the step for the page as drawn, never a larger one
  for a finger, and never write a control's height as a number.
- **The reader's text size is added to every size of text**, and the space around it stays. So never write a font size as a
  number, and give a box that holds a line of text a height in `em`, or none.

**The container owns the row, not the controls in it**
([ADR 0012](./packages/design-system/docs/adr/0012-the-container-owns-composition.md)). Declare the step once, on the
row. A control's own `size` is an override.

| Primitive | Owns | Reach for it for |
|---|---|---|
| `Inline` | a row: step, gap, alignment, wrapping | a filter row, a form row, marks in a sentence |
| `Stack` | a column: step, gap | a stacked form, a column of rows |
| `Toolbar` | leading and trailing clusters on one line, wrapping on a phone | a panel or page header, a row of actions |
| `FieldAction` | an empty label line above one unlabelled item | the submit button at the end of a form row |

- `controlSize` on a primitive (or `data-control-size` on any element) sets the step for
  everything inside, down to the nearest container that declares another.
- **The gap is the step's**, so a row of small controls is closer together.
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

## 7. Type

Barlow for headings and reading, JetBrains Mono for code. Both ship with the package, and so do the symbols they lack:
**no character the system draws itself is ever left to the reader's operating system**, because it would draw a
different one, or none. `pnpm check:fonts` holds that. A component uses one of the three stacks and never writes its own.

**Barlow draws Latin and Vietnamese, and JetBrains Mono adds Cyrillic and Greek.** A page in another script names a face
for it in `--ds-font-body-more`, `--ds-font-display-more` and `--ds-font-mono-more`. That face comes after the system's
own and its symbols, so it draws only what they lack, and before the operating system's. `--font-barlow` and
`--font-jetbrains-mono` replace a face outright.

The title of a front page has a face of its own (§10).

**Code ligatures are on, except in print.** `!==` and `=>` are joined into one sign, as they are in an editor. The sign
keeps the width of its characters, and what is copied is what was typed. PDF viewers copy something else, so print turns
them off. Where a reader has to see each character, set `font-variant-ligatures: no-contextual`.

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
`AppShell` round it; `page` is one you read, and the default. The group labels follow (`type-group`), so nobody decides
label by label.

**Type the word normally and let the component draw the capitals.** `<Badge>FAILED</Badge>` is a
mistake: some screen readers spell a typed capital out. `src/caps.test.ts` lists every use in a component
and which of the three it is.

### Geometry and time

A theme varies colour and is picked at runtime. A **Medium** varies geometry and time and is picked at build time, by what
is being made: `web`, `video` or `graphic`. The package publishes only the web's, until something is drawn with the
others. No token varies on both
([ADR 0004](./packages/design-system/docs/adr/0004-two-axes-level-and-medium.md)).

`video` is **not** the web scaled. Its type steps are its own, and its motion is measured in whole frames.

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

**The other loops follow the same clock.** Indeterminate `Progress` marches one cell at a time through three, and slows
under reduced motion. `Skeleton` and a live dot blink, and hold still under it, because a placeholder's shape already says
what is coming.

**A tape of items holds, then replaces.** `TickerTape` shows one item, then swaps in the next. It is one live mark, so one to a page. Anything that advances on its own can be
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
- **Parts of a whole have no colour role yet**, so nothing that needs one, such as a context window, is drawn with borrowed
  accents.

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
- **Evidence gets the width.** Tables and diffs span their container, with tabular figures.
- **A row of figures is one strip**, not a row of boxes, and never a hero.
- **Nothing to show is a result.** An empty list says what was looked for and that none was found.

### Change is coloured by direction and sized by how much

A figure with a declared direction (`higher-is-better` or `lower-is-better`) is `intent.success` when it
moves that way and `intent.danger` when it moves against it. Below 2% it stays uncoloured and says
"within noise". At 10% or more it is bold, with a rule beside it. A change with no declared direction
keeps the `delta` roles. `DeltaValue` is the one implementation.

### Words on a chart give way in an order

A chart is given data nobody has seen, so its words are placed by what fits, and never by a fixed number of
pixels. No two touch, none leaves the chart, and what gives way is always the least that can:

1. **Fewer steps on the axis**, two to five round numbers in one unit for the whole axis. The axis stays.
2. **Fewer digits**, `12.8k` and then `13k`, until two bars that look different would read the same.
3. **Another place.** A name goes on two lines, upright bars turn sideways, and a name beside a point moves
   to the nearest clear spot with a line to it.
4. **Left out, the most important last.** A warning's words go before a danger's, and its line stays.

The exact value is always read out. `src/lib/chartText.ts` is the one implementation, and
`chartLabels.test.tsx` draws each chart on random data to hold it.

### The blocks of a chart are coloured by what they say

| The series are | `colorStrategy` | What differs |
|---|---|---|
| different things | `categorical` | the hue, and the strength with it |
| steps of one thing, such as low to high | `ordered` | the strength: one hue, light to strong |
| one that matters, and the others | `emphasis` | one in colour, and greys |
| good or bad | an intent as the `accent` | the meaning |

Up to four fills are at least 0.08 apart in OKLab in both themes, in high contrast, with each kind of colour
blindness and with no colour at all. `src/lib/seriesFills.ts` is the one implementation, and its test measures it.
Lines go over a fill only where its hue is all there is: from the fifth series, and with a reader colour set on.

### A page declares its chrome

A permanent sidebar and top bar are two bands of navigation round the work, all day. `AppShell` has
neither: the content comes first, and the menu is one press away.

- **`AppShell` has no setting for its chrome.** Each `ShellPage` decides, by whether it has something to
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
