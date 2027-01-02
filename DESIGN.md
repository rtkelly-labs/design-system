# DESIGN.md — the manifesto, and the decisions under it

**@umbound/design-system** · the visual language for everything rtkelly labs makes: engineering tools, documentation,
writing, terminals, and what agents generate.

This file is the portable form of the brand, written for a person or an agent arriving with no context and asked to
make something that looks like the rest. It holds decisions, not values: those are in `src/theme/`, and in the
[token files](./packages/design-system/tokens) generated from it, installable as
`@umbound/design-system/tokens/slate.tokens.json`.

**This file says what the design intends, and code holds the rules that follow from it.** Each rule names the heading here
that it enforces, and says so when it fails, so a finding leads back to the reason. `pnpm rules` prints them the other way
round: each intent with the rules that hold it, then the intents that no rule can hold. Those are the ones to read. A
project that uses the package runs the rules about colour, type, form and restyled parts with `ds-lint`.

So before adding a rule, take the first of these that can be done: make it impossible to break, lint it, or measure it.
What goes here is the intent, in a heading that says it.

How the system is built is in [`docs/adr/`](./packages/design-system/docs/adr/), what one component does is in its own
documentation, and the `design-taste` skill is how to judge a screen. Paths here are inside
[`packages/design-system/`](./packages/design-system).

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

| Theme | Character |
|---|---|
| `slate` | Coloured chalk on slate: one lightness band, so hue carries the meaning. The dark one |
| `sketch` | Warm paper, near-black ink, blue-grey pencil, pen-coloured accents |

Neither is derived from the other
([ADR 0003](./packages/design-system/docs/adr/0003-two-levels-independently-authored.md)), so look at both: the ground that
is hardest to read on is a different one in each.

**Each surface has its own hand.** On `slate` a shape is filled solid, as with the side of a stick of chalk. On `sketch`
a pen draws the edge that matters, a hard pencil draws construction lines, and a shape is filled by hatching: a solid
block of colour on paper reads as the slate drawing with the lights turned up. Lines are ruled on both, never wobbly. Only
the drawing changes from one to the other, never a size, a time or a behaviour
([ADR 0007](./packages/design-system/docs/adr/0007-drawing-varies-by-level.md)).

## 3. Colour is addressed by job, never by appearance

A component says `bg-surface-raised` or `text-intent-danger`, never a hue
([ADR 0001](./packages/design-system/docs/adr/0001-hues-declared-below-roles.md)). What each group is for:

| Group | For |
|---|---|
| `surface`, `text`, `border` | grounds (§5), ink and edges |
| `accent` | emphasis, carrying no meaning |
| `intent` | meaning: `info`, `success`, `warning`, `danger` |
| `delta`, `deltaGround` | change, as a comparison reports it |
| `statusGround`, `statusInk` | the fill a warning or danger mark is drawn on, and the word on it |
| `syntax`, `codeGround` | source code, by what each token is, and what it is drawn on |

**Emphasis is not meaning.** A red accent is a visual choice, and a red intent says something is wrong. So no accent shares
a colour with success, warning or danger.

**Change is not a verdict.** An added line is not a success and a removed one is not a danger: whether a change is
acceptable is somebody's decision, and a diff painted in `intent` has made it for the reader. A move is neither good nor
bad, so it has no hue.

**The blocks of a chart are coloured by what they say**: different things by hue, steps of one thing by strength, one that
matters against greys, and good or bad by intent. They can be told apart without the hue, and `src/lib/seriesFills.ts`
measures it for every reader. A number on a shade can be read, so no shade is between 45% and the full colour
(`src/lib/shades.ts`).

**The standard colours are chosen for how they read, and a reader can pick others.** Do not tone one down for a reader
who has a setting ([ADR 0018](./packages/design-system/docs/adr/0018-accessibility-is-the-readers-choice.md)).

**Ten hues are the ceiling.** The closest pair is already near the limit at which two colours can be told apart, so adding
one means solving the whole set again.

## 4. Contrast is arithmetic, and it is a gate

Colour has a definition of correct that a machine can check. `pnpm check:contrast` measures every pair, on both themes and
under every reader setting, and `--report` prints them. The floors, and why each is what it is, are in
`src/theme/contrast.ts`. If it fails, the colour is wrong, not the floor.

## 5. A ground says what sits on it

| | What sits on it |
|---|---|
| `surface.base` | the page itself, and the data on it: cards, tables, logs, charts and figures |
| `surface.raised` | what is above the page, or marks part of a panel: a menu, a panel's header, the row under the pointer |
| `surface.sunken` | wells and inputs: recessed into it |
| `surface.overlay` | nothing: it is the scrim behind a dialog |
| `codeGround` | code, an editor, the lines of a diff and a terminal, everywhere. What is around them takes the page |

**A panel of data is flat.** Its frame says where it ends. That leaves `raised` to mean something inside it, and a raised
panel would hide a header, a hovered row and a selected one.

**Elevation is carried differently on each theme**: by the shadow on `sketch`, where the step in tone is barely visible,
and by the tone on `slate`. Do not widen `sketch`'s ramp or invent a fourth surface to even them out.

**Selection is a fill or an edge, never a ground.** The surfaces are close in lightness because they layer, so a chosen tab
marked by one of them is invisible on `sketch`. Use an accent fill or a 4px accent edge, and change the text as well, so
the state is not only a colour. A pressed control takes the fill. A selected row takes the edge, with the ground that a
hovered row has.

## 6. Form

Corners are square, everywhere: it is the most recognisable single property. A quiet frame is 1px and a strong one 2px.
Buttons keep 2px at every weight, because the edge is what says they can be pressed.

### Weight: the budget for frames and shadows

The heavy frame, the offset shadow and the filled mark are the **strong** drawing, and they read as emphasis only while they
are rare. When every card was framed and lifted, nothing stood out. So **quiet is the default everywhere**, and four things
may be strong, each because somebody asked with `weight="strong"`:

1. the page's **one primary action**;
2. a **warning or danger** mark;
3. the **one card that needs attention**;
4. the **one figure or procedure the page is about**.

- **Weight belongs to the molecule.** The atoms inside follow it, because a badge does not know whether its card is the
  one that matters.
- **There is no strong mode for an application.** If everything is louder, the one card that needs attention cannot stand out.
- **Table headers are never strong.** There is one on every table. `Tag` and `Avatar` are always quiet: there are many to a
  screen.
- **Warning and danger are a ground, not an ink**, at every weight, so neither reads as the lesser.
- **An alert has one badge**, for how bad it is and how live it is. The colour is the severity. How much of it is drawn, and
  the icon, say whether it is firing, pending or resolved.
- **What is not emphasis keeps its drawing when quiet**: a selected tab tells the reader where they are, and a floating
  layer's shadow is elevation.
- **A change of state keeps the size.** Status changes while someone is reading, and nothing beside it should move.

### One icon has one meaning

There is one set, Material Symbols in its Sharp style at one weight, and each icon has one meaning wherever it is met.
`src/icons/index.ts` says which means what and how to add one, and `src/icons/drawn.ts` how to draw one that Material does not
have. An icon beside words is hidden from assistive technology, so give it a `label` only where no words say the same.

### The container decides the line

Controls that share a line share a height and a centre line
([ADR 0011](./packages/design-system/docs/adr/0011-one-control-height-scale.md)), and the container decides both, not the
controls in it ([ADR 0012](./packages/design-system/docs/adr/0012-the-container-owns-composition.md)). Reach for `Inline` for a
row, `Stack` for a column, `Toolbar` for a header with actions at its end, and `FieldAction` for the submit button of a form
row.

**The reader's density moves the whole scale, and their text size is added to every size of text.** So pick the step for the
page as drawn, never a larger one for a finger, and never write a control's height or a font size as a number.

### A part is placed, not restyled

An app places a part and asks for another look by prop. It does not restyle one, because a value it writes over is one
the reader's settings no longer reach
([ADR 0025](./packages/design-system/docs/adr/0025-what-a-consumer-may-change.md)).

## 7. Type is asked for by role

Barlow for headings and reading, JetBrains Mono for code, each through a role and never a size
([ADR 0017](./packages/design-system/docs/adr/0017-type-is-asked-for-by-role.md)). **No character that the system draws is
left to the reader's operating system**, because it would draw a different one, or none. A page in a script that these faces
lack names a face for it, and that face draws only what they cannot.

### The type budget

Monospace is an aggressive face: large, it is a strong mark, and small, it is the hardest text on the screen to read.
Dashboards are where this fails first, because they are mostly small, dense, scanned text.

- **Barlow** is for everything people read or scan, table cells, captions, buttons and form controls included.
- **Mono** is for figures at stat size, and for real code, paths, hashes and commands at any size. Never for a caption, a
  kicker or a cell that is not code.

**Inline code is part of its sentence**: the face and a light tint mark it, with no border and no colour of its own.

### A character carries information

It is never decoration. A tree's branches and a grid's shaded cells say something, so they stay. An edge or a rule says
nothing, so it is a CSS border, and a mark from a terminal belongs in one.

### Which kind of label it is

§1 says where capitals go. This says which text is which:

| Text | What it does | Example | Capitals |
|---|---|---|---|
| Page title | Names the page, once, large | a report's title | unless it is a name or somebody's own words |
| Status | Gives a state, from a fixed list | failed, needs you | always |
| Group label | Names the set of controls or links under it | Repository, Getting started | only on a page you work in |
| Anything else | A heading, a field, a caption, a tag, a button | Repository name, `#api` | never: they destroy a name such as `media-transcoder` |

**A page says once what it is for.** `data-type-set="dense"` is a page you work in, and `page`, the default, one you read.
Sizes and group labels follow, so nobody decides label by label.

## 8. Motion is the form, moving

A motion that breaks a rule of §6 reads as wrong in exactly the way a rounded corner does.

| The form says | So motion |
|---|---|
| Nothing is rounded or blurred | **Steps, it does not glide.** An eased or continuous loop is the soft shadow of time |
| Edges are drawn, not implied | **Is a drawn mark**: a filled cell, a hatched quarter. Never a sweep, a shimmer or a cross-fade |
| Emphasis is a budget | **Is one live mark to a region.** The rest hold their first frame, and their elapsed time is what moves |
| Offsets sit beside, not under | **Moves the mark, never the layout** |
| Contrast is arithmetic | **Is declared.** A period is a multiple of the clock, and a component is given `now`, so a frame can be drawn again |

**Reduced motion slows an indicator and never stops it**, because a spinner that has stopped looks like a page that has
hung. Motion that carries no information is removed. Text is swapped, never typed out or faded. Anything that advances
on its own can be paused by keyboard and by touch, and starts paused under reduced motion.

`web`, `video` and `graphic` each have their own sizes and time
([ADR 0004](./packages/design-system/docs/adr/0004-two-axes-level-and-medium.md)). `video` is not the web scaled.

## 9. Agent surfaces

What an agent is doing reads the same in every view: `TraceViewer`, `ToolCall`, `RunTree`, `WorkingLine`, and any board
built from them. They all read the one span tree in `lib/trace.ts`, and none keeps a copy of the run.

| State | Mark | Bar | Word |
|---|---|---|---|
| running | the quadrant (`Spinner`) | hatched | `running` |
| done | a tick | solid, in the accent | `done` |
| waiting on a person | a raised hand | outlined in `intent.warning` | `needs you` |
| failed | a solid octagon | solid `intent.danger` | `failed` |

- **The one emphasised count is the one that needs a person.** Totals are plain.
- **Time and money sit together**: `duration · cost`.
- **Bars are painted by outcome**, never by service or agent.
- **A payload lives behind a disclosure**, capped with words and never faded out.
- **Parts of a whole have no colour role yet**, so a context window is not drawn in borrowed accents.

## 10. Pages

### The first screen

A page is judged at **390 × 844**, because pages are reviewed on a phone. Above that fold it names three things, in this
order, and nothing competes with them:

1. **The subject**: its title and identity.
2. **Its state**: the one sentence a reader came for, such as whether it can merge, then the reason in plain words.
   `PageState` draws it.
3. **Whether action is needed**: counts, worst first. `1 warn · 1 needs review · 2 pass`.

Everything else is below and quieter. **Fold what is fine** behind a line that says how many it holds. **Say a thing
once.** An application starts in the work: no hero, no welcome, and no sentence describing itself.

### Space first, and a box last

- **Density is high.** These pages are scanned and worked in. Space separates groups and does not decorate.
- **Boxes come last.** Try alignment and space, then a rule, then a ground, and only then a frame. A box is for something
  that is picked up, opened or compared as a unit.
- **Loudness follows importance.** Where you are is louder than how to get back. What needs a person is louder than a total.
- **One accent to a region**, and a chart or a bar inside wears the same one or none. `intent` is exempt, because it is
  meaning.
- **The coloured bar is for one place**: over the section tabs of a page with a big title. It is the strongest mark after
  that title.
- **A list, or a table.** Things that each have a name and a state are an `ItemList`, with the ones that need somebody
  first. Values compared down a column, sorted or selected are a table.
- **One reading line.** Use two columns only when both fill, or hold different things. Ask the container how many fit, not
  the window.
- **One question to a screen only when an answer decides the next.** That is `Wizard`. Fields that do not depend on each
  other are one form.
- **Tie far things together.** A value at the far end of a wide row needs a rule under the row, or to move closer.
- **Evidence gets the width.** Tables and diffs span their container. A row of figures is one strip, not a row of boxes.
- **The words on a chart fit what it is given**, and the least important gives way first: steps of the axis, then digits,
  then a better place, and only then a label. None touch, and the exact value is always read out. `src/lib/chartText.ts`
  says how.
- **Nothing to show is a result.** An empty list says what was looked for and that none was found.
- **A change is coloured by its declared direction and sized by how much**, so noise stays quiet. Without a direction it is
  only a change (§3). `DeltaValue` does both.

### A front page has its own rules

A front page introduces something. It may have three things that no other page has, and the samples under `Front pages`
show how each is drawn:

- **One large picture, in flat colour.** Hatched across half a screen, nothing in it leads. The other drawings on the page
  are still hatched.
- **One light that glows, on `slate` only.** It is the single thing in the system that is blurred.
- **A title in the statement face**, Big Shoulders Display, as large as its space allows and for nothing else.

### An application has no permanent chrome

A sidebar and a top bar are two bands of navigation round the work, all day. In an `AppShell` the content comes first, and
the menu is one press away. The page decides how much chrome it gets by what it needs kept on screen, and the data
decides the form of the menu, so neither is a setting to get wrong. **Colour is place**: each group of destinations has
one accent, and an intent is kept for what needs acting on.

## 11. Voice

Terse and technical, in plain words and sentence case. A control says exactly what happens: `Publish`, then
`Published`.

## 12. If you are an agent building something on this brand

Read §1, then the section for the thing you are drawing. Take values from the token files, not from this prose. Then run
`ds-lint` and fix what it says, and look at the result on both themes, at 390px and on a wide screen, with real content.
`sketch` is the one that breaks. The `design-taste` skill says what to look for.
