# DESIGN.md — the brand outline

**@rtkelly-labs/design-system** · the foundational visual language for rtkelly labs (`@rtkelly-labs`):
engineering tooling (`oxbow`, `rig`, `Diffra`), documentation portals (`docs.ryankelly.dev`),
technical publications (`ryankelly.dev`), terminal interfaces, and agent-generated presentation layers.

This file is the portable form of the brand. It is written for an autonomous coding agent or engineer arriving
with no context and asked to make something that looks like the rest of it. Everything here is
generated from or verified against `src/theme/levels.ts`, which is the only place a colour
originates — see [`docs/adr/0002`](./docs/adr/0002-one-source-many-emitted-surfaces.md).

Machine-readable form: [`tokens/palette.<level>.tokens.json`](./tokens), Design Tokens Format
Module 2025.10, installable as `@rtkelly-labs/design-system/tokens/midnight.tokens.json`.

---

## 1. The character, in one paragraph

**Brutalist neon terminal.** Hard edges and no rounding at all. Offset shadows that sit beside
an element rather than blurring under it. 2px drawn borders. High-chroma accents on a
near-black ground, or ink on warm paper. It should read as a CRT and a drafting table, not as a
SaaS dashboard.

The form carries the identity, not terminal marks. Components draw no brackets, `>` prompts or
`//` rules, and monospace is spent rarely and big (§7's type budget).

**What it is not:** soft shadows, gradients, rounded cards, Inter-on-white, an indigo accent,
glassmorphism, emoji as section markers. If a generated design drifts toward any of those, it
has regressed to the mean and is wrong.

## 2. Two themes, not a light-and-dark pair

There are exactly two, and **neither is derived from the other** — see
[`docs/adr/0003`](./docs/adr/0003-two-levels-independently-authored.md).

| Level | `data-theme` | Character |
|---|---|---|
| **Midnight** | `midnight` | Coloured chalk on slate `#1e2428`: one lightness band, so hue carries the meaning. The dark half of the pair. |
| **Sketch** | `sketch` | Warm paper `#f5f3ec`, graphite ink, pen-coloured accents. Not the dark theme lightened; a different drawing. |

The levels are deliberately **not** named `dark` and `light`. `midnight` names a ground and
`sketch` names a surface and a way of drawing on it; neither is a synonym for its polarity. That
keeps `polarity` a real declared property rather than collapsing into the level name — which is
what keeps a third level cheap to add — and it means both the `dark:` and `light:` variants
survive alongside `midnight:` and `sketch:`.

`sketch` is also the name `rtkelly13/blog` has used for its light theme since 2026-07-14, so the
consumer's existing `.sketch` rules keep their selector.

An inversion of neon-on-ink is neon-on-white, which is a third thing nobody wants. The two
themes also have opposite tightest grounds — dark's is its `raised` surface, light's is its
`sunken` — so no single transform produces one from the other.

## 3. Colour is addressed by job, never by appearance

The single most important rule. A component says `bg-surface-raised` or `text-intent-danger`.
It never says `cyan`. See [`docs/adr/0001`](./docs/adr/0001-hues-declared-below-roles.md).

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
| `codeGround` | one colour | what a code block is drawn on; see §5 |

`accent` and `intent` are deliberately separate. Emphasis is not meaning: a red *accent* is a
visual choice, a red *intent* says something is wrong.

`delta` is separate from both. An added line is not a success and a removed one is not a
danger: whether a change is acceptable is a policy's decision, and a diff painted in `intent`
has made it for the reader. The groups may share a Hue (`delta.added` and `intent.success`
are both green, `delta.removed` and `intent.danger` both red) without sharing a meaning: the
Role a renderer asks for says which job the colour is doing.

The aliases are the same on every Level. `intent.info` is `accent.primary`, `delta.added` is
`intent.success` and `delta.removed` is `intent.danger`. No accent shares a colour with
`intent.success`, `intent.warning` or `intent.danger`, so an accent never reads as a status.

### Hues — what a Target addresses when it has no notion of jobs

A terminal has sixteen positions named by colour and no concept of a keyword. So a Hue
vocabulary is declared *underneath* the Roles, referenced by them, and **never addressed by a
component**.

| Hue | Midnight | Midnight bright | Sketch | Sketch bright | Angle | Note |
|---|---|---|---|---|---|---|
| `red` | `#ff8585` | `#ff939b` | `#bd0010` | `#8f002a` | 17° | Danger and ANSI red.
| `orange` | `#ff8c00` | `#ffba85` | `#974503` | `#6c3700` | 58° | The ANSI slot between red and yellow.
| `yellow` | `#dcb548` | `#ffeaab` | `#705a00` | `#534200` | 92° | Brand. Attention without alarm.
| `green` | `#68da78` | `#c0ffb8` | `#006b2e` | `#024f00` | 142° | Brand. Success and ANSI green.
| `teal` | `#34d399` | `#00f7ae` | `#006859` | `#004d34` | 163° | The cool half of green; ANSI has no slot for it.
| `cyan` | `#38c8e0` | `#88ebff` | `#006675` | `#004b56` | 212° | Brand, and the most-used hue in the estate.
| `blue` | `#38bdf8` | `#8cd7ff` | `#1450d7` | `#004e6d` | 233° | Information. A sky blue at 233 degrees by heritage rather than a true blue.
| `violet` | `#b9a6ff` | `#ddd4ff` | `#7d00f4` | `#5b0a8a` | 295° | Added by this work — no canonical violet existed. Fills ANSI magenta-adjacent space.
| `magenta` | `#ee92ea` | `#ff88fd` | `#a300ad` | `#7f0080` | 328° | ANSI magenta, which no Role previously reached.
| `pink` | `#fd81bc` | `#ff8ebe` | `#b4006c` | `#8a0052` | 354° | Brand. Emphasis, and the neon-terminal signature.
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

**Do not use `--color-black` or `--color-white` for this.** They are deprecated compat aliases
tracking `surface.base` and `text.primary`, so `--color-black` resolves to `#ffffff` on the
`sketch` theme — a token named for an appearance holding warm paper. The `white` level, where
it resolved to literal `#ffffff` and the inversion was starkest, is gone with the collapse; the
alias is still the wrong shape.

## 4. Contrast is arithmetic, and it is a gate

Colour is the one axis with a machine-checkable definition of correct, so it is checked.
`pnpm check:contrast` audits **386 pairs — 193 per theme** on every build and fails CI, plus 24 selection devices and 36 Role→Hue agreement checks. The per-theme figure is the one to reason from: it is what a third theme would add.

| | Floor | Why |
|---|---|---|
| text, `accent`, `intent` | 4.5:1 | WCAG AA |
| **`palette`** | **5.5:1** | above AA on purpose — an editor draws selection, diff and find-match backgrounds *behind* the same tokens, and a palette solved to exactly 4.5 has no room left to tint the ground |
| `palette.bright` | 4.5:1 | emphasis, not body text |
| `border.strong`, `border.default` | 3:1 | non-text UI, WCAG 1.4.11 |
| `border.subtle` | 1.4:1 | decorative hairline — must be visible, not accessible |

**Separation is measured in OKLab ΔE, not luma.** Solving a set of hues to the same contrast
against one ground equalises their luma by construction — the measured spread across these ten
is 1.000–1.009, so a luma test rates the entire palette as identical. Minimum ΔE is 0.04.

## 5. Background hierarchy

Four grounds per theme, each answering a different question. Not decoration.

| | What sits on it |
|---|---|
| `surface.base` | the page itself |
| `surface.raised` | panels, cards, menus — above the page |
| `surface.sunken` | wells, inputs — recessed into it |
| `surface.overlay` | the modal scrim; the only value carrying alpha |

A code block has a ground of its own, `codeGround`: recessed on `midnight`, where it is the
`sunken` slate, and a white sheet on `sketch`, where the pens read clearest. The prose around it
stays on the page.

Two things that are not obvious:

**Elevation is carried differently on each Level.** On `sketch` it is the shadow, not the
background: the `base → raised` step is ΔE 0.037, barely visible on its own, and a `6px 6px 0`
offset shadow with a 2px border does the work a subtle fill does in a soft design. On `midnight`
it is the tone first: `raised` is visibly lighter than the page (1.23:1), and the offset shadow is
kept but is darker than the surface that casts it. A shadow is never lighter than what casts it;
`pnpm check:contrast` asserts that on both Levels. Do not widen `sketch`'s ramp or invent a fourth
surface.

**The light scrim inverts which ink applies.** `surface.overlay` composited over `sketch`'s page becomes a mid-grey, on which `text.primary` scores 2.3–2.5:1 and *fails*, while
`text.inverse` scores 5.4–5.9:1. So anything painted on `sketch`'s scrim uses `text.inverse` —
the opposite of `midnight`. No gate can currently see this; it is tracked in #81.

## 6. Form

| | |
|---|---|
| **Radius** | Zero. Everywhere. Non-negotiable — it is the most recognisable single property. A *token* on the Medium axis, not a reset: `theme.css` redefines Tailwind's whole radius scale to it, so `rounded-lg` is square without this package reaching into your document. |
| **Shadows** | Hard offsets, never blurred: `2px 2px 0`, `4px 4px 0`, `6px 6px 0`, in `--ds-shadow-color`. Per-role variants exist so a card can lift in its own accent without naming a hue. |
| **Borders** | 2px is the load-bearing weight. Edges are drawn, not implied. |
| **Glow** | `--shadow-glow-accent` exists and is for the neon surfaces only. Not for UI chrome. |

### Emphasis is a budget

The frame, the offset shadow and the filled mark are the **strong** drawing, and they read as
emphasis only while they are rare. So **quiet is the default everywhere** (`DEFAULT_WEIGHT`): with
no `data-weight` declared, nothing is strong. A molecule opts in with `data-weight="strong"`
(`<Card weight="strong">`) and the atoms inside follow it through the `strong:` variant.

Three things may be strong, each by explicit opt-in: the page's **one primary action**
(`<Button variant="primary" weight="strong">`), a **warning or danger** mark, and the **one card
that needs attention**. Table headers never are. Warning and danger are drawn as a ground with
their word on it, not as an ink, at every weight; strong adds the frame and shadow on top. See
[`docs/adr/0010`](./docs/adr/0010-emphasis-is-a-budget.md).

### Composing controls on a line

Controls that share a line share a height and a centre line. There is one control-height scale,
and every inline control takes a step of it — see
[`docs/adr/0011`](./docs/adr/0011-one-control-height-scale.md).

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
[`docs/adr/0012`](./docs/adr/0012-the-container-owns-composition.md). Declare the step once, on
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
| Mono | IBM Plex Mono → symbols → Courier New |
| Pixel | VT323 → symbols → monospace |

"Symbols" is the same pair of shipped faces in every stack: Symbols Nerd Font Mono (icons, the
private-use area) then DS Symbols (arrows, box drawing, blocks, geometric shapes, dingbats, `⌘`,
Greek; a subset of JetBrains Mono, OFL-1.1). Both are `unicode-range` bounded, so they draw only
what the text face lacks.

Fallback chains are load-bearing: when the web font has not loaded, the next entry decides the
metrics, and a different fallback reflows the page.

**The text faces are latin-only, and no symbol reaches the operating system.** IBM Plex Mono has
no box drawing and Nerd Fonts' symbol set has none either, so every ASCII-art rule, `✓` and `⌘`
used to be drawn by whatever font the machine had — Courier New on the CI runner, no glyph at all
for `⌘` there. DS Symbols draws them now, at the same 600/1000 advance as IBM Plex Mono so box
drawing keeps the mono column width. `pnpm check:fonts` fails when a character rendered in `src/`
has no shipped glyph in any of the four stacks, and when a component writes a font stack of its
own instead of using one of the four, since that skips the symbol faces entirely. `--list` prints
the census.

### The type budget — where each face goes

The terminal flavour comes from a few loud marks on a quiet page, not from setting the whole
page in them. Monospace is an aggressive face: at display size and weight it is the signature,
and at caption size it is the hardest text on the screen to read. Dashboards are where this
fails first, because they are mostly small, dense, scanned text.

| Face | Use it for | Never for |
|---|---|---|
| **Body** (Barlow) | Everything people read or scan: running text, labels, descriptions, table headers and cells, captions, notes, buttons, nav | — it is the default; reach for it first |
| **Display** (Barlow, bold) | Headings. Uppercase only at title scale | small labels, body copy |
| **Mono** (IBM Plex Mono) | Large and bold: stat values, a hero label, step numbers. And real code, paths, hashes and commands, inline or in blocks | running text, captions, table cells, kickers, form controls, anything small and dense |
| **Pixel** (VT323) | A single decorative mark on a neon surface | anything that has to be read |

**No terminal marks.** Components do not draw `[ ]`, `>` or `//` round their own text. The marks
were the voice of a terminal, and once capitals and heavy frames went they read as a costume.
`bracketed` and `BracketText` remain for a page whose subject is a terminal, and are off by
default.

**A character may carry information, never decoration.** A tree's branches, a flow's arrow and a
grid's shaded cells say something, so they stay. An edge, a corner or a rule says nothing, so it is
a CSS border: a figure's frame is 1px `border.default` with its title inside it, and a `Divider` is
a hairline in `border.subtle`, dashed on `sketch`.

When a design feels too plain, the fix is the form — a heavier border, an offset
shadow in the section's accent, a sunken well — not another bracket or another mono label.

**Geometry and time are the second axis, and they are declared.** A Level varies colour and is
picked at runtime; a **Medium** varies geometry and time and is picked at build time by which
artifact is being emitted. There are three — `web` (CSS pixels, wall clock), `video` (a fixed
1920×1080 frame, frame clock) and `graphic` (a fixed `viewBox`, no time base) — and no token
varies on both axes.

`theme.css` carries exactly one, the web Medium: `--ds-space-*`, `--ds-type-*`,
`--ds-leading-*`, `--ds-weight-*`, `--ds-stroke-*`, `--ds-elev-*`, `--ds-radius-*`,
`--ds-duration-*`, `--ds-ease`, `--ds-layer-*`, `--ds-focus-*` and `--ds-control-*`. The prefixes deliberately
do not collide with the colour ones: `--ds-text-primary` is an ink, `--ds-type-body` is a size.

`video` is **not** the web scaled — its type steps are its own, and its motion is measured in
whole frames because a fractional frame lands a render mid-transition. See
[`docs/adr/0004`](./docs/adr/0004-two-axes-level-and-medium.md).

**The contrast floor is Medium-keyed too**, which is the part most easily got wrong: colour
values do not vary by Medium, but the floors they must clear do. `pnpm check:contrast` defaults
to the web floors; `--medium=video` and `--medium=graphic` enforce the stricter 7:1 frame floors
and report **58 of 386 pairs below minimum**. That is deliberate, not a regression — no video or
graphic artifact is emitted yet, and only the `web` run gates CI. If palette values ever move,
those 58 are the number that moves first.

## 8. Motion

Motion is the form, moving. Every rule in §6 has a counterpart in time, and a motion that breaks
one reads as wrong in exactly the way a rounded corner does.

| The form says | So motion |
|---|---|
| Zero radius, nothing blurred | **Steps, it does not glide.** A loop advances in discrete steps, as a cursor jumps cell to cell or a pen moves point to point. An eased or continuous loop is the soft shadow of time. |
| Edges are drawn, not implied | **The moving part is a drawn mark**: a lit cell, an inked side, a hatched quarter. Never a gradient sweep, a shimmer or a cross-fade. |
| Mono is spent rarely | **Motion is a budget: one live mark per region.** A group header, a working line, a pending button. Rows in it hold their first frame still, and their elapsed time is what moves. |
| Offsets sit beside, not under | **Motion moves the mark, never the layout.** An animated mark has a fixed box, and nothing beside it shifts by a pixel. |
| Two themes, each drawn on its own | **One clock, two drawings.** The box, the steps and the period belong to the Medium and are the same on both Levels. Only how a step is drawn belongs to the Level ([`docs/adr/0007`](./docs/adr/0007-drawing-varies-by-level.md)). |
| Contrast is arithmetic | **Time is declared.** A period is a whole multiple of the Medium's `considered`, and a component takes `now` as a prop rather than reading the clock, so a story, a snapshot or a video frame is a function of its inputs. |

**The quadrant is the reference mark.** A square in `border.subtle` with one quarter drawn in
the accent, stepping clockwise round its four quarters, one step per `considered`, so a loop is
four of them. On `midnight` the quarter is a lit cell, a block cursor on a CRT. On `sketch` it is
hatched in pen with 45° section lines, over the square as a 2H construction line. Same box, same
four steps, same clock.

**Reduced motion slows an indicator to a third of its speed and never stops it**, because a
spinner that has stopped is indistinguishable from a page that has hung. Motion that carries no
information is removed outright.

**Text is swapped, never animated.** A phase label is replaced. It does not type itself out,
shimmer or cross-fade.

**The other loops follow the same clock.** Indeterminate `Progress` marches: a cell a third
of the track wide, through the track's three cells, one per `considered`, as a terminal draws
`[■  ] [ ■ ] [  ■]` (`ds-march`; a third of the speed under reduced motion, never stopped).
`Skeleton`, and `FreshnessIndicator`'s live dot, blink: lit for two `considered`, dimmed for two, as
a block cursor does (`ds-blink`; removed under reduced motion, because a placeholder's geometry
already says what is coming). `ds-spin`, `ds-pulse` and `ds-track`, the rotation and the two eased
loops these used to wear, no longer draw any component; their tokens stay only because `theme.css`
is a consumer contract.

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
  | done | `✓` | solid `accent.primary` | `done` |
  | waiting on a person | `!` | outlined in `intent.warning` | `needs you` |
  | failed | `✕` | solid `intent.danger` | `failed` |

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

## 10. Voice

Terse. Technical. Lowercase in code contexts, `UPPERCASE_SNAKE` for the rare terminal-flavoured
label. Plain section headings; no brackets (§7). No exclamation marks, no marketing
adjectives, no "seamlessly" or "effortlessly". A control says exactly what happens: `PUBLISH`, then `PUBLISHED`.

## 11. If you are an agent building something on this brand

1. Read the token files, not this prose, for values — `tokens/palette.<theme>.tokens.json`.
2. Address Roles. If you find yourself writing a hue name in a component, stop.
3. Zero radius, 2px borders. Hard offset shadows on the few strong things only: quiet is the
   default (§6, emphasis is a budget).
4. Set text in Barlow. Monospace only large and bold, or for real code. No brackets, `>` or `//`
   round labels. If a dashboard is mostly mono labels, it is wrong.
5. Both themes, always. Test `sketch`; it is the one that breaks.
6. Never use pure black as a page ground. `surface.base` is `#121316` on dark, and the darkest
   declared value anywhere is `#0c0d0f`.
7. Contrast is a gate, not a guideline. If `pnpm check:contrast` fails, the colour is wrong —
   not the gate.
8. Motion steps, and it is spent once per region. If every row on a screen has a spinner, it is
   wrong. If a loop glides or fades, it is wrong.
9. Agent state is a word and a shape before it is a colour: `running`, `done`, `needs you`,
   `failed`.
10. Controls on one line take one step of the control scale (§6), declared on the row
    (`Inline`, `Toolbar`), not on each control. If a button, a field and a select beside each
    other are three heights, a size is mixed or the row was written by hand.
