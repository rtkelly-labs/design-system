# Changelog

Pre-1.0 and moving fast. **Every minor may break.** There are two consumers —
`rtkelly13/blog` and this package's own Storybook — both in the same estate and
migrated in the same change, so compatibility between 0.x versions buys nothing
and is not attempted: no deprecation shims, no alias layers, no staged removals.

Proper release notes start at 1.0. Until then this file records only what a
consumer has to *do*, newest first. The reasoning lives in the pull requests and
in [`docs/adr/`](./docs/adr/).

## Unreleased

**Rows that are read out as a sentence start with what they show, in its order.** Someone who speaks to their computer can then say what they see. What is not on screen follows. Change tests that look for the old names:
- `TraceWaterfall` and `TraceViewer`: `cart.load 120ms, cart, starts at 40ms`, not `cart.load, cart, starts at 40ms, takes 120ms`. The name is now the row's text and not an `aria-label`, so `describeTraceSpan` is gone.
- `RunTree`: `bencher haiku-5.5 Benchmark against upstream · 1 tool call done $0.03 16.8s · 24k tokens`, not `bencher, haiku-5.5, done, Benchmark against upstream, $0.03, 16.8s, 1 tool call`. The same goes for `describeRunNode`.
- `LogViewer`: `Oct 22 14:00:00.000, Info, web, Request started, time in UTC`. `UTC` was after the time.
- `ServiceMap`: `auth, svc, 40 req, 0% err, avg 30ms, p95 34ms, service, 0 errors in 40 requests, called by 1 service, calls 0 services`.
- `AppShell`: the dock's last button is `All, Works menu`, or `All, 5 in Jobs, Works menu` when something there needs acting on.
- `DocsHeader`: the search button is `Search ⌘K, documentation`. With no `searchShortcut` it is still `Search documentation`.
- `Card`: the link that shows `Learn more` is `Learn more about` and the title, not `Link to` and the title.

**A setup mistake says so.** Nothing to do. A theme level this version does not have, such as `midnight`, draws the page on `slate` and warns in development; it used to throw and leave the page blank. `ThemeProvider` also logs an error in development when the stylesheet is loaded but the Tailwind utilities are not, which used to draw every component as a bare browser element without a word.

**One frame deep, and columns that fit where they are.** The older components now follow the composition rules in
`DESIGN.md` §10. Nothing to do unless a page restyles their inside. `TrackCard` rows, `ToolCall` payloads, the details of
`TraceViewer`, the comments in `DiffView` and the signature in `SymbolCard` no longer have a box of their own.
`ReportDetails` is a fold between two rules, not a box. `Swatch` groups, `Decision`, `TermGrid`, `MetricStrip`,
`FileChangeTree`, `ServiceMap`, `ToolCall`, `DiffView`, `ChangeIndex`, `VerdictBand` and `ColophonCard` take their columns
from the space they are in, not from the window. The root of `VerdictBand` and of `ServiceMap` is no longer the grid or
the row itself, so a `className` that changed either has to go.

**Charts and backgrounds can be drawn at any moment**, for a video frame or a scroll position. Nothing to do. `barsBetween(from, to, moment)` and `seriesBetween` give a chart's data part of the way to its values. `BarChart` takes `valueDomain`, which holds its axis while the bars move, and `formatValue`. `GeneratedBackground` takes `moment`, from 0 to 1, for the still. `animated` still runs on a clock, so do not capture it.

**React 19 is required.** `react` and `react-dom` 18 are no longer allowed: nothing tested them, and `CodeTabs` crashed there. Upgrade React first.

**Five faults are fixed.**
- A `Tag` with an `onClick` and no `href` is a `<button>`, not a `<span>`, so the keyboard can press it. Do not put one inside a link or another button, and give its ref the type `HTMLButtonElement`.
- `ExperimentsView` has a button in each card when it has an `onSelectExperiment`, and the whole card still presses.
- `DataTable` keeps what was typed in a cell when its simple `columns` are written inline. TanStack `ColumnDef`s still have to be defined outside the component, or memoised.
- `SlideDeck` goes back to its own size when Escape leaves fullscreen.
- `useCopyToClipboard` gives keyboard focus back when it has to use the older way of copying.

**`Pagination` is a strip on a rule, with no boxes.** The current page is a thicker piece of the rule, and the ends are arrows. Three things to check:
- It has no padding of its own (it had 24px above and 32px below), so space it from outside. If you passed `className="p-0"`, drop it.
- It starts at the left and no longer spreads to both edges. `className="text-center"` or `text-end` moves it.
- The navigation region is named `Pagination`, not `Pagination Navigation`, and the narrow form reads `7 of 20`, not `7 / 20`, and is always as wide as on the last page. Change tests that look for either. `label` names it, for two on one page.

`totalPages` can be left out when nobody has counted: give `hasNext`.

**`TablePagination` is new, and `DataTable` uses it.** The foot of a table: which rows these are and how many there are, the page size if you give `onPageSizeChange`, and the pages, where a gap opens a field for a page number. A `DataTable` with a `pageSize` has it already when there is more than one page, so if you wrote your own "1–25 of 300" under one, show yours only when the rows fit on one page.

**`AppShell` is a new component under the old name.** It has no sidebar and no top bar: the menu is one press away and the page has the whole window. `AppSidebar`, `AppSidebarNav`, `AppTopbar`, `AppMain` and `AppNavItem` are gone. To move an application:

| Was | Now |
|---|---|
| `<AppSidebarNav items>` | `groups` on `AppShell`: `[{ label, items }]`. Every page has an `href`; a `badge` is a `note`, with a `noteIntent` if it needs acting on |
| `activeId` | the same name, on `AppShell` |
| `onNavigate` | the same name, but **the link is no longer followed**: with it set, changing the page is yours to do. If you only listened to it, leave it out and use a `LinkProvider` |
| `<AppMain label>` | `<ShellPage title>`, which draws the `<h1>`, so drop the page's own |
| `<AppTopbar actions>` | `actions` on `ShellPage` |
| what was in the top bar | `context` on `ShellPage` if it must stay on screen, or else `facts` on `AppShell` |
| the sidebar's `footer` | `settings` and `facts` on `AppShell` |
| `sidebarOpen`, `defaultSidebarOpen`, `onSidebarOpenChange` | `open`, `defaultOpen`, `onOpenChange` |
| smaller titles by default | `data-type-set="dense"` on `AppShell` |

`menu="launcher"` draws the menu as tiles: an entry's `live` puts a figure or a few words on its tile, and `highlight` says what the one coloured tile means. `dock={['orders', 'proofs']}` keeps a few pages under the bottom edge, for a mouse on a wide screen. `data-weight="strong"` draws its lines heavier.

**A set for inspecting code is new.** Nothing to do. These are first versions, and nothing outside this repository has used them yet: tell us what does not fit.
- `DependencyCircle`: what uses what, on a circle, with the things that use each other in the danger role.
- `CodeView`: a file's lines under their own numbers, with some of them picked out and what was found said underneath. It brings no highlighter; give it `tokens`.
- `ReferenceList`: every place a name is used, as its line of code, grouped by file. Give it the places; it searches nothing.
- `DependencyLink`: one link of a drawing, and the lines that make it. `DependencyCircle` takes `onLinkSelect`, which adds a Lines button to each neighbour of the selection.
- `SymbolCard`: what a name in code is, how it is declared, where, and how much uses it. `SymbolPopover` opens the same from the name, in text or in a line of `CodeView`.
- `DependencyNeighbours`: one item, what uses it on the left and what it uses on the right. Press a neighbour to put it in the middle. It takes the graph `DependencyCircle` takes.
- `FileStrips`: files as bars, each as long as its code, marked where something is.
- `DependencyLayers`: layers in order, counted between, with only the links that break the rule drawn and named.
- `ScatterChart`: things measured two ways, to find the ones that are high on both. For code, size against how often a file changes.
- `SplitPane`: two panes with a divider that can be dragged or moved with the arrow keys.

**`AppsIcon`, `ClipboardIcon` and `DesktopIcon` are new.** Nothing to do.

**A stale `FreshnessIndicator` says less.** It reads `Stale · 5m ago`, not `Stale · updated 5m ago`, so it takes no more room than when it was fresh, and does not wrap and move the page when the data goes stale. Update a test that looks for the old words.

**Heading anchors are the ones `github-slugger` makes.** `slugify` and `Slugger` promised that and missed it three ways, so a link built from one could go nowhere on a page built by `rehype-slug`. Emoji, symbols and punctuation outside ASCII are dropped (`🚀 Getting started` is `-getting-started`). A space at an end is a hyphen, and a tab or line break is dropped: the text is no longer trimmed. A repeated heading skips a number another heading has (`Example`, `Example`, `Example 1` ends in `example-1-1`). Check links you have written by hand to such headings.

**`ColorField` is new.** A colour to type, to choose in the browser's picker, or to pick off the screen where the browser can. `toHex` says whether what was typed is a colour, and `nearestColors(value, LEVELS.sketch.accent)` finds the tokens that look most like one. `PipetteIcon` is new too. Nothing to do.

**A moved change is neutral, not violet.** `--ds-delta-moved` is the colour of `text.secondary` on both themes, so a moved line no longer looks like a keyword. Nothing to do if you show a mark beside it, as `ChangeCount` does; if you told a move apart by colour alone, add one.

**A plain divider is lighter.** The rules inside `TrackCard`, `Accordion`, `AlertList`, `RunTree`, `TickerTape`, `DiffView`, `CodeView`, `ReferenceList` and `DrawingSheet` are drawn in `border.subtle`, as `Divider` is. Outlines, table rules and the rule under a heading stay in `border.default`. Nothing to do.

**`Select` is as wide as its longest option.** In a row it was as wide as the option chosen, so choosing another moved everything beside it. It now takes the width of its longest option, up to 20rem, as a native `<select>` does. A row of them may be wider than it was and wrap sooner: give one a width with `className` where that matters. A `Select` that fills its column is unchanged.

**`FileDrop` and `StagedFiles` are new.** `FileDrop` is a field to choose files in or drop them on; it holds a drop to `accept` and `maxBytes` and names what it did not take. `StagedFiles` lists what was given while it waits, is sent or fails. `useFileDrop` makes anything else, such as a whole page, somewhere to drop files. Neither sends anything. `UploadIcon` is new too. Nothing to do.

**`ContextMenu` is new.** A `Menu` for the thing under the pointer, on a right click, a long press or the keyboard's menu key: `<ContextMenu label="Actions for billing" trigger={<TableRow>…</TableRow>}>` with `MenuItem`s inside. Keep each action somewhere visible as well. A field inside keeps the browser's menu, and so does an area with `disabled`. `TableRow` now takes a ref, which React 18 needs for this. Nothing to do.

**`SegmentedControl` takes its size from its row.** It was 36px high everywhere, so it stood level with no button or field. In an `Inline`, a `Toolbar` or anything with `data-control-size` it is now that step, and `md` (40px, 16px text) in none. Put it in `<Inline controlSize="sm">` for about the size it was. On a touch screen each choice is still at least 44px high, so there it can be taller than its row.

**Segmented `Tabs` scroll when they do not fit.** The strip scrolls, as the other three variants did, and no longer widens the page on a phone. Nothing to do.

**A `Stack` is never wider than what it is in.** Nor is an `EmptyState`, or its action. In a column that does not stretch its items (`align="start"`), a wide table or a `Tabs` strip inside pushed them past the edge; they now stay inside, and scroll. Nothing to do.

**`AppShell` cannot be scrolled out of place.** Its footer waits below its edge, and a page that scrolled something into view, or a page in a frame that did, could move the whole shell up by the footer's height. It now clips. Nothing to do.

**The theme is chosen with the reader's accessibility settings, and the panel of them is called Display.** Under both providers the theme is the first of them, in `AppShell`, `DocsHeader` and `A11yMenu`, and `DocsHeader` no longer has a menu for it as well. What to do once you mount `A11yProvider`:
- If you pass a theme in `AppShell`'s `settings`, remove it, or it is there twice.
- If you built a theme menu for a header, put `<A11yMenu />` in its place.

**Readers have accessibility settings.** Colours (Red-green, Blue-yellow, No colour), contrast and motion. High contrast makes every surface pure white or black. Wrap the application in `<A11yProvider>` inside `ThemeProvider`, and add `getA11yInitScript()` to the script in the head. `AppShell` and `DocsHeader` then show the settings; in a header of your own, place `<A11yMenu />`. Where a page has both, pass `accessibility={false}` to `AppShell`. A state you show only by changing a surface needs a `high-contrast:` outline, unless it is a `hover:bg-surface-*` or `aria-*:bg-surface-*` utility, which gets one. `motion-reduce:` now follows the setting too. A script that reads `prefers-reduced-motion` itself does not. The standard code colours change with it, to violet, green, orange, blue and pink. See ADR 0018.

**`TimeRangePicker` fits a narrower pane.** Below about 255px its presets ran past the edge. They now close up first, to about 135px. Nothing to do.

**`ThemeProvider` stores a level only when the reader picks it.** It also stored the one it took from the OS or the page, so a site stopped following the OS after the first visit. Nothing to do. A level that is already stored still counts as a choice.

**Code and terminals share one ground.** `DiffView`, `Terminal` and `TerminalOutput` now sit on `codeGround`, as `CodeBlock` does: white on `sketch`, the darkest slate on `slate`. Give an editor or a terminal of your own `bg-code-ground`, and leave what is around it on the page.

**An address stays inside a `NoteBlock`.** A web address or a path in a note, or in the error a `ResourceState` shows, ran past the frame. It now breaks. Nothing to do.

**Open tabs follow a theme picked in another.** So do a page and its iframes on the same site. Nothing to do. A provider that must keep its own level takes `persist={false}` or `scoped`.

**Violet is purpler, and calmer on paper.** `violet`, and so `accent.secondary`, is `#ca95fe` on `slate` and `#7719b6` on `sketch`. On `slate`, `orange` is `#fe9b45`, `blue` is `#47c5ff` and `pink` is `#ff8bbf`. Nothing to do unless you copied the values; reinstall the `slate` terminal scheme for its new blue.

**A long name stays inside a `StatCard`.** A label or value with no space to break at, such as a resource name, ran past the card's edge. It now breaks. Nothing to do.

**Nine controls are new.** Nothing to do. They are first versions, and nothing outside this repository has used them yet: tell us what does not fit.
- `Combobox`: one of a long list, found by typing. It takes the `options` `Select` does, and an option can name a `group`. For a list too long to send, `onSearch` says what was typed and `loading` says you are fetching.
- `MultiCombobox`: the same for several answers, listed under the field with a button to take each away.
- `DatePicker`: a day, typed in the browser's own date field or picked from a calendar. The value is `YYYY-MM-DD` text. `min`, `max` and `isDateDisabled` rule days out.
- `DateTimePicker`: the same with a time, as `YYYY-MM-DDTHH:mm`, a wall-clock time with no zone.
- `DateRangePicker`: a first and a last day, typed or picked from one calendar.
- `Slider`, and `RangeSlider` with two ends. `onValueCommit` is for work too slow to do on every step.
- `CommandPalette`: `commands`, grouped and found by typing. It binds no key, so open it from your own `⌘K` handler and from a button.
- `Accordion` and `AccordionItem`: sections that open and close. Closed text stays in the page, where the browser can find it.
- `TreeView`: nested `items`, opened a branch at a time, with one that can be chosen. `checkable` ticks any number instead, a branch with everything in it. An item with `hasChildren` calls `onLoadChildren` when it opens.

**`Modal` takes `initialFocus`.** A ref to the element to focus as it opens, such as a search field. Without it, focus goes where it did. Nothing to do.

**`Select` shows the highlighted option in forced colours.** In Windows high contrast nothing said which option the arrows were on. Nothing to do.

**Icons are Material Symbols, Sharp, at weight 400**, and `lucide-react` is no longer a dependency. Square corners and slimmer lines, one meaning for each icon. What to do:
- If you import from `lucide-react` and relied on this package to install it, install it yourself, or use the icons exported here: `CloseIcon`, `CheckIcon`, `SearchIcon` and 88 more. An application loads the ones it uses.
- An icon takes `size` (`sm` to `2xl`) or follows the text it is in. It hides itself from assistive technology unless it is given a `label`.
- `Checkbox` is ticked with a tick, not an `X`, and a chosen `Select` option has a tick, not `>`. A test that looks for those characters looks for `[data-slot="icon"]`.
- `Toast` draws a triangle for a warning and a circle for danger, as `NoteBlock` does. They were the other way round.
- A status has an icon and not a character: `CheckIcon` for done, `FailedIcon` for failed, `HandIcon` for waiting on a person, `WarningIcon` for a warning. A test that looks for `✓`, `✕` or `!` looks for the word.
- New: `MoreIcon` for a menu of actions and `DragIcon` for a handle, in place of typed `...` and `::`.
- New: `drawIcon` draws an icon Material does not have, and `iconProblems` says what in it does not match ([`DESIGN.md` §6](../../DESIGN.md)).

**A figure is quiet or strong**, like a card. `FigureFrame`, `DrawingSheet`, `IndexedSection` and `Steps` take `weight`; quiet is a thin box with the title inside it, and numbered steps; strong is 2px, with the title in a bar, and a tick in each step that is done. The dashed frame with a mark at each corner is gone. What to do:
- Remove `corner` from `FigureFrame` and `surface` from `IndexedSection`. The type `FigureSurface` is gone.
- For the heavier drawing you had in `DrawingSheet` and `IndexedSection`, pass `weight="strong"`, on the sheet if you have one.
- A `FigureFrame` inside something strong stays quiet. Pass it `weight="strong"` too if you want it strong.
- A quiet figure inside something framed is a line, not a box. If your own container has a frame, put `data-framed` on it. To choose, pass `form="box"` or `form="line"`.

**Arrows, joining lines and fold marks are drawn, not typed.** `FlowDiagram`'s arrows and the lines that join `Timeline` entries are lines, and `ReportDetails` and `DiffView` open with a chevron, not `[+]`. Nothing to do.

**`Steps` shows progress only when a step has a `state`.** Without one it is plain instructions; before, a step with no state counted as done. New: `marker` on a `Step`, and `stateLabels`.

**Capitals are signposts** ([`DESIGN.md` §1](../../DESIGN.md)): the page title, a status, and a group label on a page you work in. Everything else is as you typed it. What to do:
- A page you work in says so: `data-type-set="dense"` on it, or on `<body>` so that menus and dialogs have it too. Put it on your `AppShell`. Without it, the group labels of `Fieldset`, `FilterBar`, `AlertList`, `ServiceMap` and menus are as typed.
- `Badge` draws its label in capitals when `accent` is an intent. For a state in another accent add `status`; for something that is not a state, such as a version, use an emphasis accent or `status={false}`. Type the label normally: `Failed`, not `FAILED`.
- `Card` draws its `badge` as a `Badge`, where it had a look of its own: info and success are framed and not filled, and warning is yellow on paper. For a label that is not a state, pass one: `badge={<Badge status={false}>v2</Badge>}`.
- `Tag`, `MetadataGrid`'s tags, `Tabs` captions, `SiteHeader`'s brand, `TLDR`, `Avatar`'s initials, table heads and captions are no longer changed to capitals.
- `SeverityBadge`, `StatusMark`, `DeltaValue`, `TelemetryGauge` and `NoteBlock` hold their words in sentence case and draw the capitals. A test that looks for `WARN` looks for `Warn`.

**A page title stands on a 2px line, not in a double-ruled box.** `PageTitle`, `Hero` and the `h1` of `Prose`. For the box, pass `framed`; `framed={false}` can go.

**The lines of `SiteHeader` and `SiteFooter` are 2px**, not 4px. Nothing to do.

**`AppShell` shows one colour at a time.** Open, its close mark is no longer filled and its search field has no outline: one line under the row takes the colour of the group you are in while you type, and is the page's own line otherwise. Every focus ring in the index is in its group's colour.

**`AppShell`'s index takes its form from its data.** Nothing to do unless you test it. New, on any entry and at any depth, in `groups` and in a `ShellPanel`:
- `preview` shows what an entry looks like, beside the list, on hover and on focus. Give it several, each named, and they can be stepped through. On a phone or a touch screen the list is tiles with the previews on them, all drawn at once, so keep them light.
- `groups` in a section lists its parts, with the pages of one beside them. `items` can hold sections.
- Right and left go in and out of a section, and Enter goes to the entry called what was typed before one that only mentions it.
- An index longer than its window says so on a line at its end, naming the groups that are out of view. Nothing to do.
- Changed: the index opens in the section that holds the current page, not at the top. A test that opens it and looks for a top-level entry goes back out first.

**The headings of `TableOfContents` and `DocsSidebar` are quiet**: as written, in the text colour, and not in spaced capitals in the accent. Nothing to do.

**`TickerTape` shows one item at a time** in place of a scrolling line, with pause and next buttons. What to do:
- Delete `pixelsPerSecond`, `brakeDuration`, `spoolDuration` and `onVelocityChange`: there is no velocity.
- Rename `paused` to `defaultPaused`. It sets how the tape starts and is read once: the reader plays and pauses it from there.
- `title` defaults to `Latest`. The tape no longer draws `>` or `/`, so write items in sentence case.
- `endAddon` is not drawn where the tape is under 56rem wide.

**Glow, the pixel font and brackets are removed.** What to do:
- `shadow-glow-*` is gone, with no replacement: use `shadow-hard-*`, or no shadow.
- `font-pixel`, `--ds-font-pixel`, `fontVar.pixel` and the `@fontsource/vt323` dependency are gone. Use `font-mono`, or load the face yourself.
- `BracketText` is gone, and so is the `bracketed` prop of `Button`, `PageTitle`, `Hero`, `NerdIcon` and `Glyph`. Delete the prop.

**`theme.strict.css` is new, and optional.** Import it in place of `theme.css` and Tailwind's own colours, font families, corners and shadows do nothing: `bg-slate-500`, `font-serif` and `shadow-lg` draw nothing. `styles.css` bundles the regular theme, so import `prose.css` and the fonts yourself with it. [What it removes](./docs/agent-guardrails.md). Nothing to do.

**The terminal schemes are named `Slate` and `Sketch`**, not `RTK Midnight` and `RTK Sketch`. If you copied one into Windows Terminal, update `colorScheme` when you copy it again.

**A card keeps its size when its weight or accent changes.** `Card` takes the width of a strong frame or an accent stripe out of its padding, so nothing around it moves. A quiet card with no accent is unchanged. A strong one is a few pixels shorter, and the text of an accented one starts 3px further left, in line with the cards beside it. Remove any padding you added to even them out.

**Every quiet frame is 1px, and small prose is in Barlow.** `StatCard`, `RunTree`, `AlertList`, `ColophonCard`, `TrackCard`, `BarChart`, `IncidentTimeline`, `VerdictBand`, `MetadataGrid`, `ReportDocument`, `ServiceMap`, `TraceViewer`, `LogViewer`, `ToolCall`, `EmptyState`, `NoteBlock`, `ExperimentsView`, `ObservabilityConsole`, `TLDR`, `CodeBlock` and `Prose` tables drew a 2px frame at the default weight; those with a strong drawing keep 2px there. `Card` and `NoteBlock` body text leaves mono, and `Prose` table headers are no longer upper-case or in the accent. Nothing to do unless you compare screenshots; each boxed component is 2px smaller in both directions.

**`sketch`'s greys are blue-grey, not brown.** `text.muted`, `border.default`, `border.subtle`, `accent.quiet` and `syntax.comment` change, at about the same lightness. The paper, the ink and the pen colours do not. Nothing to do unless you copied a value: `#5c5546` is `#4b5767`, `#8f8672` is `#778495`, `#c8c3b4` is `#bdc4cc` and `#6a6252` is `#576475`.

**The dark theme is called Slate, and its id is `slate`.** It was `midnight`, and nothing answers to that name now. What to do:
- Replace `midnight` with `slate` wherever you name the level: `data-theme="slate"`, `defaultLevel="slate"`, `LEVELS.slate`, `ds-report --theme slate`. A `data-theme="midnight"` left in your HTML is not an error, and leaves the page on the default theme.
- Rename the `midnight:` variant in your classes to `slate:`. Tailwind drops a variant it does not know without a word, so search for it.
- Import `tokens/slate.tokens.json` and `terminal/slate.*`. The terminal theme is now `Slate`: install it again and pick it by that name.
- A reader's saved `midnight` is ignored, so they get their system's light or dark theme until they choose again (your `defaultLevel`, with `followSystem={false}`). To keep their choice, rewrite the stored value before the theme script runs.
- Change a test that looks for "Midnight".

**`Pipeline` is new.** Work moving through stages, and where it has stopped. Give it `stages`, each `done`, `running`, `blocked`, `waiting` or `skipped`; a stage can have `steps`, an item with `branches` is a fork, and a stage or a step takes a `detail` and any `content`. `density="compact"` is one line a stage, with the rest in a preview on hover or press. `orientation="horizontal"` runs left to right where there is room, up to seven stops. Nothing to do.

**`StatCard` and `MetadataGrid` keep a width in a flex row.** Both collapsed to their padding where nothing gave them a width. `StatCard` now asks for 14rem inside its padding and `MetadataGrid` for 28rem, and both still shrink to a narrower parent. In a grid, or with a width of their own, nothing changes. Remove a `min-w-*` you added for this, or keep it: yours wins.

**Several `=` filters on one field match any of them.** `matchFilters` with `status=failed` and `status=cancelled` used to match nothing. Every other pair still narrows. If you relied on two `=` on a field that holds a list to require both, call `matchFilters` once for each; two `~` also require both, but match part of a word.

**Filters compare numbers.** `FilterBar` and `parseFilter` read `duration>5`, `>=`, `<` and `<=`, which were a text search, or a field named `duration>`. `FilterOperator` has four more members: a `switch` or a `Record` over it needs them. `<` and `>` in other text, such as `List<string>`, are still text.

**`Pagination` measures its container, not the window.** The page list shows from 38rem of room, and the `7 / 20` status below it, so a pager in a narrow pane on a wide window no longer runs out of it. Outside a pane, the list now also shows on windows of 640px to 767px. In a flex row the pager asks for 38rem; give it a width to change that.

**`DataTable` keeps your place when `pageSize` changes.** It turns to the page that holds the first row on screen, not to page one. Nothing to do.

**`AsciiGauge` is `Gauge`.** No component is named for being drawn in characters. Rename the import, and `AsciiGaugeProps` and `AsciiGaugeVariant` with it. CSS or tests that select `[data-slot^="ascii-gauge"]` select `gauge`, and the slots inside figures are `figure-*`, not `ascii-frame-*`. The `ascii` option is gone too, from `variant` on `Gauge`, `gaugeVariant` on `TelemetryGauge`, and `glyphs` on `UptimeStrip` and `ActivityGrid`: use another, or pass `glyphs` your own list of characters.

**`Card`'s `asciiArt` is `art`.** Rename the prop.

**A gauge has no brackets unless you ask.** For the old look of `Gauge`, pass `brackets={['[', ']']}`. `TelemetryGauge` has none. `UptimeStrip` and `ActivityGrid` no longer take `glyphs="hash"`: use the default shading, or pass your own list of characters.

**A divider is a line, not characters.** `Divider` and `---` in `Prose` are one hairline, dashed on `sketch`. What to do:
- Remove `variant` and `pattern` from `Divider`. `DIVIDER_PATTERNS`, `DIVIDER_MARKS` and `DividerVariant` are gone.
- `AsciiDivider` is gone, from MDX too. Write `<Divider />`, and `DividerProps` for `AsciiDividerProps`.

**The focus ring's colour is a setting.** Set `--ds-focus-color` on an element or a container; unset, it is `accent.primary` as before. `ErrorSummary` uses it: a focused summary has one red edge, not a blue ring round a red border. So does a field with an `error`. Nothing to do.

**Code has its own colours.** `syntax` (`keyword`, `string`, `constant`, `function`, `type`, `comment`, `punctuation`) and `codeGround` are new: `--ds-syntax-*`, `--ds-code-ground`, `text-syntax-*` and `bg-code-ground`. Point your highlighter's theme at them instead of at `accent` and `intent`. `CodeBlock` draws on `codeGround`, which is recessed on `slate` and white on `sketch`. A `LevelDefinition` of your own needs `syntax`, `syntaxHue` and `codeGround`.

**Labels on code are plain.** A `CodeBlock`'s file name is `text.primary` and the language is `text.muted`; inline code in `Prose` takes the colour of its sentence. They were accents. Nothing to do unless you matched those colours.

**A button in a field row goes in a `FieldAction`.** `<Inline align="field">` no longer moves items that have no label. Wrap the submit button, `<FieldAction><Button>Add</Button></FieldAction>`, or it sits level with the labels instead of the controls. In development, a `Button` there without one is warned about once.

**`DESIGN.md` says how parts go together.** §6 and §10 have six new rules: a field on a line has a width, a line of words may wrap, a button is about twenty characters, an inner `Stack` is tighter, one frame deep, and columns fit their container. The examples of `Inline`, `Toolbar` and `FieldAction` put a bare `Input` on a line, where it takes all of it. If you copied one, give the field a box with a width.

**`Modal`, `AlertDialog` and `Drawer` take `open` and `onOpenChange`.** They replace `isOpen` and `onClose`, and match `Popover`, `Menu` and `Tooltip`. Write `<Modal open={open} onOpenChange={setOpen}>`. `onOpenChange` is given `false` on every dismissal, so a handler that clears something else is `(next) => { if (!next) clear(); }`.

**Interface text is set in Barlow, not in mono.** Buttons, fields, labels, messages, badges, navigation, tables and chart labels move to the text face, with tabular figures where numbers line up. Code, paths, ids, tokens, logs and span names stay in the mono face. If a table cell or a badge of yours holds code, wrap it in `<code>` or give it `font-mono`.

**Components no longer draw terminal marks.** `[ ]`, `>` and `//` are gone from titles, labels, field messages, tooltips and empty states. What to do:
- `Slide`'s footer no longer says `BRUTALIST PRESENTATION ENGINE`.
- A test that finds a dialog, tooltip or field message by `'[ Title ]'` or `'> Message'` finds it by its own text.

**Type roles.** `type-heading-1` to `type-heading-4`, `type-body`, `type-label`, `type-note`, `type-data`, `type-stat`, `type-code`, `type-status` and `type-group` set the font, size, weight and case of a piece of text by what it is. `data-type-set="dense"` on a container draws them smaller, and group labels in capitals, on a page you work in, and overriding a setting such as `--ds-font-mono`, or one role such as `--ds-role-label-strength`, swaps it for everything inside. Every field of every role is yours to change, and a set of your own is one `[data-type-set="yours"]` rule. `TypeSpecimen` shows them all. A heading's number is how large it is drawn, and not its tag: 36, 28, 20 and 16px on a page you read, and 24, 20, 18 and 14px on one you work in. Buttons and form controls use them for their font and strength, and keep the control scale's sizes, so text areas and a `Select`'s options now match the field at every `size` (16px at `md`, were 14px). `SegmentedControl`'s label is strong and its choices are not, and `ErrorSummary`'s title is 20px (was 18px) ([ADR 0017](./docs/adr/0017-type-is-asked-for-by-role.md)).

**Dialog titles use the type roles.** The title of a `Modal`, a `Drawer` and an `AlertDialog` is `heading-3`: still 20px, or 18px where `data-type-set="dense"` is on `<body>`.

**Tables, lists and records use the type roles.** They follow a set or a swapped setting like everything else. What moves by default: `IncidentTimeline` and `TraceViewer` titles are 20px (were 16px); the main figures in `TraceViewer` for an agent run and `RunTree` are 20px (were 18px); `MetadataGrid` values, a `TableFooter` and the code values in a trace's details are 14px (were 13px); a `RunTree` name is 14px (it took the page's size). Table headings are bold, not semibold.

**Cards, notes and marketing sections use the type roles.** `Card`, `NoteBlock`, `TLDR`, `TrackCard`, `ColophonCard`, `FeatureGrid`, `PricingGrid` and `CTASection`. What moves by default: a section's heading is `heading-2`, 28px (was 32px); a `PricingTier`'s price is `stat`, 30px (was 48px); a full `Card`'s title is `heading-3`, 20px (was 24px), and the title of a panel, a note or a tier is `heading-4`, 16px (was 14px to 18px). Sentences are `body`, 16px (were 14px). To have larger ones, set `--ds-role-heading-2-size` or `--ds-role-stat-size` on the page or the section.

**Titles, headers, footers and navigation use the type roles.** `PageTitle`, `PageHeader` and `StatusPage` titles are the `heading-1` role: 36px, or 24px on a dense page. They grew with the window, to 48px, 60px and 30px. Set `--ds-role-heading-1-size` on the page to have them larger. Their subtitles, and the text of an `EmptyState`, are the `body` role (16px, or 14px on a dense page), and an `EmptyState`'s title is `heading-3`. A long word in a title breaks, where it ran off a phone.

**`LatencyHistogram`'s `slo` label is above the bars**, in a row of its own with the percentiles, and no line runs through a label that fits. A chart with more than three labels is one line taller for each extra one; with a `height` of your own, the plot gives up that room.

**Charts use the type roles.** Axis and value text is `type-note`, and a chart's title and marks are `type-label`, so a swapped font or strength reaches the text inside a drawing. The titles of `LatencyHistogram` and `LatencyHeatmap` are now strong, as `TimeSeriesChart`'s is, and `BarChart`'s figures line up. The room round a plot is fixed: check a chart if you make `note` or `label` much larger.

**`DocsLayout`'s `sidebarOpen` needs `onCloseSidebar`.** An open drawer holds focus, so one that could not be closed trapped the reader. If you pass `sidebarOpen`, pass both; `DocsLayoutProps` is now a type, not an interface, so extend it with `&`.

**`Slide` no longer prints `RYANKELLY.DEV`.** It has no footer unless you give it one: pass `footer="your-site.dev"` to keep the line.

**Severity and state words are in sentence case.** The label of a `LogViewer` row reads `Warn`, not `WARN`, and `IncidentTimeline`'s status is `Resolved`. A test that looks for the capitals looks for the word.

**Text and headings are set in Barlow**, which replaces Inter and Space Grotesk. If you import `theme.css` and bring your own fonts, load Barlow or set `--font-barlow`; `--font-inter` and `--font-space-grotesk` are no longer read. `styles.css` widens the space between words by 0.06em on `body`, because Barlow's is narrow; if you import only `theme.css`, set it yourself. The smallest text is now 13px (was 12px, and 9 to 11px in chart ticks and small marks): `--ds-type-caption` and `text-xs` are `0.8125rem`, because Barlow is as tall at 13px as Inter was at 12px. Your own `text-xs` moves with it, and the time charts, `ServiceMap` and `BarChart` give their labels more room. `DS Brackets` is gone: Barlow's own brackets sit level with its capitals. On `sketch`, running text resolves to the 500 cut, because Barlow has no variable build.

**Code is set in JetBrains Mono**, which replaces IBM Plex Mono. Both are 600/1000 wide, so columns keep their width. What to do:
- If you import `theme.css` and bring your own fonts, load JetBrains Mono or set `--font-jetbrains-mono`; `--font-ibm-plex-mono` is no longer read.
- Its code ligatures are on, so `!==` and `=>` are drawn as one sign. Columns do not change, nor does text copied from a page. `styles.css` turns them off in print, because the PDF viewers in Chrome, Edge and Firefox copy the wrong characters for a joined sign; with `theme.css` alone, add `@media print { html { font-variant-ligatures: no-contextual; } }`. To see each character on screen, set the same property on `html` or on one block.

**Inline code in `Prose` is quieter**: a `surface.sunken` tint at 0.9em and medium weight, in the colour of its sentence. It was a bordered `surface.raised` chip in `accent.secondary`, semibold. Nothing to do; `--tw-prose-code` is now `currentColor`.

**`slate`'s ground is slate, not indigo.** `surface.base` is `#1e2428` (was `#12121f`), `raised` `#2a3237`, `sunken` `#171c20`; borders are the same grey, and `text.muted` and `accent.quiet` are lifted to hold 4.5:1 on `raised`. Accents and intents did not move; `palette.pink` did, by one step. Nothing to do if you address colours by role. Reinstall the terminal themes, and replace any copied hex.

**Quiet is the default weight everywhere** ([`DESIGN.md` §6](../../DESIGN.md)). Nothing draws the strong drawing (`border.strong` frame plus hard offset shadow) unless asked. What to do:
- Give the page's one primary action `weight="strong"` (`<Button variant="primary" weight="strong">`); a button, `primary` and `secondary` included, has a shadow at rest only when it is given `weight="strong"` itself or sits unweighted inside a strong molecule (a `<Card weight="strong">`), whose weight it inherits. Set `weight="quiet"` on a button there that must stay quiet. `quiet` and `danger` buttons have no rest shadow at either weight.
- `Card` defaults to `weight="quiet"` (was `strong`). Set `weight="strong"` on the one card that needs attention; it now also carries the offset shadow. `PricingTier` and `Feature` follow `Card`.
- A region written `data-weight="strong"` draws the atoms and class-drawn molecules inside it strong again; each `Card` still declares its own weight. The `quiet:` variant now matches where no weight is declared; `strong:` only inside a strong declaration. `DEFAULT_WEIGHT` is exported.
- Table headers are no longer upper-case or in `accent.primary`, and `DataTable`'s sortable headers lose their brackets. The `grid` table draws in `border.default` unless strong.
- Warning and danger marks (`Badge`, `SeverityBadge`, `StatusMark`, a warning or danger `Toast`'s title, a warning `NoteBlock`'s label) are filled: the word on the new `statusGround` role in `statusInk`. Sketch's warning ground is a highlighter amber `#f2c94c`. New roles `statusGround`/`statusInk` (`bg-status-ground-*`, `text-status-ink-*`, `--ds-status-*`), keyed `warning` and `danger`.
- Panel frames on `AlertList`, `LogViewer`, `RunTree`, `TraceViewer`, `StatCard` (boxed), `BarChart`, `ReportDocument`, `ServiceMap`, `IncidentTimeline`'s summary, `MetadataGrid`, `ColophonCard`, `TrackCard`, `VerdictBand`, `CTASection` and `ExperimentsView` draw in `border.default` unless strong. Controls keep `border.strong`.
- `StatCard` sizes its type by its own width: a card narrower than 14rem takes a `3xl` figure and plain letter-spacing on its label, a figure that still cannot fit wraps between words, balanced, rather than overflowing the card, and the change wraps under it. Four across a page no longer wrap the label's bracket, split `363 req/s`, or squeeze `+1.9s vs 6h` against the edge.
- `Tag` and `Avatar` draw a 1px `border.default` edge at every weight: no 2px `border.strong` frame, no hover or rest shadow, even inside a strong molecule. They are many per screen and tell items apart; a heavy frame on each made a board noisy.
- Rest shadows on `ErrorSummary`, `NoteBlock`, `TLDR`, `ColophonCard`, `TrackCard`, `VerdictBand`, `MetadataGrid`, `CTASection`, `Pagination` and `TelemetryGauge` now apply only inside a strong molecule. Floating layers keep theirs.
- Quiet frames are 1px, like a quiet `Card`: fields (`Input`, `TextArea`, `Select`'s trigger, `FilterBar`), the `Progress` track, the `Tabs` strip and `segmented` list, the `ReportDocument` and `PullRequestPage` header rules, the `grid` `Table`'s frame and cell rules, and the `Checkbox`, `Radio` and `Switch` frames draw 1px `border.default` unless strong, where they return to 2px (4px for the shell and header rules) `border.strong`. `border.default` keeps 3:1 against every surface on both Levels, so control boundaries still meet WCAG 1.4.11. States keep their fill at every weight, as a selected tab does. Nothing to do unless you relied on the strong edge at the default weight: write `data-weight="strong"` on the region.
- `Tabs` sit on the control scale (ADR 0011): each tab is `h-control` tall with `px-control` inset, so a tab bar inside `data-control-size="sm"` (or a `Toolbar controlSize="sm"`) is 32px. At the default `md` an `underline` tab is unchanged at 40px; a `merged` tab grows from 36px to 40px.
- `Table` rows sit on the control scale (ADR 0011): `comfortable` rows and the header row are 40px (`md`), `compact` 32px (`sm`), measured with the 1px rule. The table writes `data-control-size` for its subtree, so a control in a cell matches its row. A comfortable row shrinks from 44px to 40px, a compact one from 36px or more (a checkbox made it 37px) to 32px; a cell's height is a minimum, so wrapped content still grows it. `DataTable`'s default virtualised `rowHeight` follows: 40, or 32 when compact (was 44 and 36).
- A selected `Table` or `DataTable` row (`data-state="selected"`) is marked by a 4px `accent.primary` edge on its leading cell, not the `surface.raised` fill, which was under 1.1:1 against the page and broke the selection rule in docs/theming.md. Hover keeps its fill.
- New: `Button variant="bare"`, no edge or fill until hovered at any weight, for a toolbar's icon action. `TabsList` takes `actions`, shown at the strip's trailing end and centred on the tab row. The `underline` strip is one rule under the row, not a frame, with no top padding: put space above it in its container.
- New: `Tabs variant="editor"`, a tool's tab bar. The selected tab takes `surface.base` and a 1px accent top line (2px when strong), with regular-weight labels and one `border.subtle` rule under the strip. `TabsTab` takes `onClose` (a close button inside the tab's trailing edge, shown on the selected tab and on hover or focus, out of the tab order; a screen reader or voice control finds the selected tab's close beside the `tablist`, named by `closeLabel` or after the tab; `Delete` on the focused tab closes it and moves focus to the next tab, or the previous one at the end), `closeLabel`, and `dirty` (a square mark in the close slot and ", unsaved changes" in the tab's name, an `aria-label` included). New slots `tabs-tab-frame`, `tabs-close`, `tabs-close-action`, `tabs-dirty`. Nothing to do for existing variants.
- **Renamed:** `Terminal` is now `TerminalOutput`, with `TerminalOutputProps` and the slot `terminal-output`: the documentation block that prints a transcript. Rename it in TSX and in MDX. The name `Terminal` belongs to a new component, below, which takes no children.
- `TerminalOutput` says how a line went: a failure (`✕`, `FAIL`, `error:`, `1 failed`) is in `intent.danger`, a warning in `intent.warning`, and a passing line is quiet but for a tick in `intent.success`. It was the other way round, with passes in the accent and failures muted. Ordinary output is `text.secondary`, commands are bold with space above, and the type is `text-sm` mono wherever it is put. ANSI colours in the text are drawn as roles rather than printed as codes. New prop: `wrap`.
- New: `Terminal`, a tool's terminal pane. It takes `runs`, each a command, what it printed and its exit code, fills its container and scrolls inside it, staying at the latest line until the reader scrolls back. A run without an exit code is still going. `onCommand` adds a prompt to type at, with the arrow keys for earlier commands. It runs nothing itself. Slots `terminal`, `terminal-run`, `terminal-input`, `terminal-cursor`.

The container owns composition (ADR 0012). New: `Inline` (a row), `Stack` (a column) and `Toolbar`
(leading and trailing clusters), layout-only server components; `controlSize` on each (and on
`ButtonGroup`, `PageHeader`) writes `data-control-size`, which any element may also carry
(`CONTROL_SIZE_ATTRIBUTE`). **A control's `size` is now an override:** `Button`, `Input`, `Select`
and `TimeRangePicker` given no `size` take their nearest container's step, and `FilterBar` and
`Pagination` always do; outside any container that is `md`, so an undeclared page does not move.
Each step gains a gap (`xs` 4px, `sm` 8px, `md` 12px, `lg` 16px) and the `gap-control*` utilities;
the current step is `h-control`, `px-control`, `text-control`, `size-control-glyph`, `gap-control`.
`Button` gains `square`, the icon square of the current step. `PageHeader` gains `actions`.
**Moves:** a `Modal` or `AlertDialog` `footer` and a `Drawer` footer declare `sm`, so a caller's
footer buttons are 32px (were 40px) — pass `size` to keep them larger. `min-w-control-*` now
compiles (it emitted nothing). Replace hand-written `flex items-center gap-…` rows of controls with
`Inline` or `Toolbar` and declare the step on it, not on each control.

Every inline control takes a step of one control-height scale (ADR 0011): `xs` 28px, `sm` 32px,
`md` 40px, `lg` 48px, border included, label centred. **Heights change:** `Button` `sm` 40 → 32px,
`md` 52 → 40px, `lg` 64 → 48px (`xs` and the icon squares are unchanged); `Input` and `Select`
44 → 40px with 16px type (was 14px); `Pagination` 52 → 40px; `TimeRangePicker`'s presets 26 → 40px
by default; `FilterBar` is at least 40px. New: `size` on `Input`, `Select` and `TimeRangePicker`;
`Button` sizes `icon-xs` and `icon-lg`; `labelPlacement="beside"` on `Input` and `Select`; the
`--ds-control-*` tokens and `h-`/`min-h-`/`w-`/`min-w-`/`px-`/`text-control-*` and
`size-control-*-glyph` utilities; `CONTROL_SIZES` and the `ControlSize` type. `Input`'s native
`size` attribute (a width in characters) is replaced by the scale step; size a field with a width
class. Put controls that share a line on one step, and drop any `h-*`/`py-*` override that aligned
them by hand. `cn` now merges with the same config as the recipes.
`Input` and `TextArea` take a `ref`, which reaches the control. A `TextArea` given `onChange`, `onBlur` or `onFocus` keeps
its field's state (`data-dirty`, `data-filled`, `data-touched`, `data-focused`), which the handler used to replace.

**A `DataTable` column drawn by a function has a sort control only when it can sort.** It now reads the text of a cell
through any depth of elements. A cell drawn by a component that takes its text as a prop, `<Status value="ok" />`, cannot
be read: it used to show a control that did nothing. Give that column a `sortValue`.

`ServiceMap`, `RunTree`, `TraceWaterfall` and `AlertList` no longer take focus back from another control when they redraw,
nor lose it when the focused item is removed or folded away: it goes to the item that takes its place.

New: `GeneratedBackground`, and 40 generated drawings to put in it (`contourBackground`, `flowFieldBackground` and so
on; `BACKGROUNDS` is all of them). It fills the nearest positioned ancestor, is coloured by Roles and is a plain SVG
until you ask for `animated`, which plays it from a worker so the page's own thread does no drawing. Each has its own
default brightness behind text, for dark and for light; `brightness` scales it and `use="art"` is full strength.
**A page that animates one needs a control that sets `paused`**, and a content policy must allow
`worker-src 'self'`, or the page draws it itself. `fluid` lets the pointer stir it, with or without `animated`.
`SlideDeck` and `Slide` take a `background`, which a deck moves slowly behind every slide. See
[ADR 0016](./docs/adr/0016-generated-backgrounds.md).

New: `AppShell`, `ShellPage`, `ShellPageTitle` and `ShellPanel`, an application layout with no permanent
navigation. One control in the top left corner moves the page aside to show an index of every
destination, with search. On a wide window a page floats that control on its own, and
gets a bar only when it passes `context`: what must stay on screen while it scrolls. Below desktop
width every page has the bar. Each group of destinations has an accent, worn by the control on its
pages. `show` picks what every entry carries (icon, description, status) and `renderDetail` replaces
the status with something of the application's own. An item with `items` or an `overview` is a section:
choosing it steps into a landing page holding its pages and whatever the application adds. `settings` and `facts`
about the application are its footer: a status bar with a mouse on a wide screen, one control in the
bottom left for touch or with `footer="corner"`. A page adds to the index with a `ShellPanel`: its own links,
actions and content, for as long as it is mounted. `useAppShell` opens and closes the index from inside.

`TableOfContents` and `useActiveHeading` follow the page when an element scrolls and not the window, as in
`AppShell`. Before, the last heading was always marked.

**Capitals are now a statement or a stamp**, and everything else is in sentence case
([`DESIGN.md` §7](../../DESIGN.md)). Page titles, tags, statuses, column headings outside `Table` and
`DataTable`, and the small label over a group keep them. Section headings, card and dialog titles, buttons, tabs, navigation, field labels, figure
labels and tooltips do not. Default copy changes with it: `Close`, `Confirm`, `Cancel`, `Go home`, `Menu`, `No data`,
`On this page`, `Docs`. **A test that finds a control by its old default name needs the new one**, and labels an
application typed in capitals stay in capitals until it edits them.

The close control of `Popover`, `Modal`, `Drawer` and `Toast` is an icon that fills the corner of the header, not a boxed
`×`, and is at least 44px on touch.

New: `SegmentedControl`, one of a few ways to look at the same thing, in one frame.

`CodeBlock` under `CodeTabs` has no bar of its own when all it would say is the language.

In an article: a table's outer cells have their padding, a `Terminal` and the other figures no longer take the
article's own code and caption styles, `TLDR` and `NoteBlock` have even space round their text, and on a narrow screen a
heading's copy link is an icon at the end of the line and never a line of its own.

New agent skill, `skills/design-taste`: how to compose a screen with the system and critique it from pictures.

`Button` defaults to the new `quiet` variant (it was `tertiary`), and `secondary` is now an
outline with a hard shadow rather than an accent fill. Add `variant="tertiary"` where the old
default was wanted, and re-baseline anything showing a button. New: `variant="danger"`, sizes
`xs`, `icon` and `icon-touch` (icon sizes require `aria-label`), and `ButtonGroup`, which warns
in development when a danger button sits beside a same-hue one. Modal and AlertDialog footers
are ButtonGroups. Its sizes are steps of the control scale, below.

`NoteBlock` `type="warning"` draws in `intent.warning`, not `intent.danger`, and `type="important"` draws in `accent.secondary`, not `intent.warning`. Re-baseline any warning or important note.

New: `auditRestraint`, run by `pnpm check:contrast` beside the contrast floors. It checks the other direction, six ways: text no brighter than 16:1, dividers well below muted text, every accent at least 0.1 from every status, accents and intents in one lightness band on a dark Level, a shadow darker than what casts it, and a visible elevation step where tone carries it. Midnight as shipped in 0.20 fails all six; a test keeps it that way.

`slate` is re-authored as levelled colour on lifted indigo. The page is `#12121f` (was `#0a0a1a`), text is off-white `#e4e4e7` (was white), `border.strong` is grey `#7d7d84` (was white), `border.default` is `#6f6f77` and the offset shadow is near-black `#040408` (was white). Accents are cyan `#38c8e0`, violet `#b9a6ff` and magenta `#ee92ea`; intents are green `#68da78`, yellow `#dcb548` and red `#ff8585`, on one lightness band. Aliases now match on both Levels: `intent.info` is `accent.primary`, `delta.added` is `intent.success`, `delta.removed` is `intent.danger`, and no accent shares a colour with success, warning or danger. The `ButtonGroup` story `HueCollision` is now `DangerBesideAccent`; the danger-hue rule stays as a guard. Terminal schemes for midnight are regenerated. Re-baseline everything on `midnight`.

On `sketch`, `accent.secondary` is violet (`#7d00f4`, was success green), `accent.tertiary` is pink (`#b4006c`, was danger red) and `intent.warning` is the palette yellow (`#705a00`, was orange). No accent on `sketch` shares a colour with a status any more, so a default `tertiary` Button no longer reads as destructive. Re-baseline anything on `sketch` showing a secondary or tertiary accent or a warning.

`BarChart` with `onBarClick` renders `role="group"` with bar buttons named "LABEL: VALUE" instead of `role="img"`. Update any test that finds that chart by `img` role. Without `onBarClick` the bars no longer show a pointer cursor or hover fade.

Square brackets in the display face are centred on its capitals, by a face of two glyphs (`DS Brackets`) at the head of
`--ds-font-display`. An application that sets that variable itself should add it there.

**The sizes for each Medium are no longer exported.** `MEDIA`, `MEDIA_DEFINITIONS`, `CSS_MEDIUM`, `isMedium` and the types `Medium`, `MediumDefinition`, `TypeStep`, `TypeStepName`, `Motion` and `ControlStep` are gone. Nothing outside this package drew with the `video` and `graphic` sizes. What to do: for the web's sizes use the `--ds-*` variables, such as `--ds-type-title`, and for its contrast floors `WEB_FLOOR`. For video, lay the page out at 960×540 and render it at twice the size ([`deterministic-rendering.md`](./docs/deterministic-rendering.md)).

## 0.20.0

Review surfaces and lighter page weight. Re-baseline snapshots of anything showing a page title,
a bracketed title, a divider, `SaasLandingPage`, or the pages that now use quiet cards.

The review family: `VerdictBand`, `StatusMark`, `ProvenanceStrip`, `DeltaValue`,
`ChangeCount`, `ChangeBar`, `ChangeIndex`, `DiffView`, `KeyedDiff`, with
`parseUnifiedDiff`, `countDiff` and `diffAnchor`. `DiffView` lines take review `comments`.
Only the verdict carries a strong border and shadow; the rest of the family is ruled or
hairline-framed.

`ReviewReportPage` and `PullRequestPage` compose the family into whole pages: the report a
comparison tool such as Diffra emits, and a pull request under review. Both ship with sample
data (`DEFAULT_REVIEW_REPORT`, `DEFAULT_PULL_REQUEST`) and appear on the site's examples.

`StatCard` takes `appearance="quiet"` and `Card` takes `weight="quiet"` (passed through by
`Feature` and `PricingTier`), for figures in a row and panels beside a heavier object. Defaults
are unchanged. `SaasLandingPage` now draws its features and non-recommended plans quiet:
re-baseline its snapshots.

`PageTitle` and `Hero` take `framed` (default `true`); `SaasLandingPage` passes `false`, so its
deploy terminal leads. `BracketText` joins each bracket to its neighbouring word with a no-break
space, so a wrapping title no longer strands a `]` on its own line, and `PageTitle` balances its
lines. `Divider` now runs the full width of its container: a start cap, a fill sized to whole
characters with CSS `round()`, and an end cap. An explicit `pattern` is drawn as before.
Re-baseline anything showing a page title, a bracketed title or a divider.

Every type the public API names is now exported (#452). Model-based, type-surface and on-demand
mutation tests (#450, #451), the Stitch sync pipeline (#442) and the `design.md` /
`machine.design.md` split (#443) are internal. Nothing to change.

## 0.19.0

Pieces for operational apps, upstreamed from the rig hub (rtkelly13/rig#274). Nothing to change.

- `usePolledResource(load, { key, intervalMs, enabled })` loads, then polls while the page is
  visible, keeps the last good answer when a later load fails, and returns `updatedAt` for
  `FreshnessIndicator`. A new `key` clears the old answer rather than showing it as current
  (#440).
- `ResourceState` renders a resource's loading, failed, stale and ready states around a
  render-prop body (#440).
- `DataTable` takes `selectedKeys`, `onSelectionChange`, `isRowSelectable` and
  `selectionLabel` for controlled row selection. Paginated, the header checkbox selects the
  current page; a refused row's reason is its checkbox's description (#439).
- `InlineAction` is a link-styled action for table cells and prose: a `button`, or an `a`
  through `LinkProvider` when given `href` (#437).
- `formatBytes` writes a byte count in its largest unit, binary and labelled `KiB` by
  default, SI with `{ base: 1000 }` (#436).
- `DrawingSheet` and `IndexedSection` take `surface`, and `FigureSurface` is exported (#420).

## 0.18.0

A `delta` role group — `added`, `removed`, `moved`, and `deltaGround` `added`, `removed`,
`hunk` for diff rows — as `text-delta-*`, `bg-delta-*`, `fill-delta-*` and
`bg-delta-ground-*`. Change is not meaning, so it does not use `intent`.

`FileChangeTree` and `ChangeSummary` colour changes with the `delta` roles. `FileChangeTree`
no longer paints an added file as a success or a modified one as a warning; `ChangeSummary`'s
signs no longer follow `palette`. Nothing to change in code. Re-baseline both figures.

## 0.17.0

Traces. `TraceWaterfall` and `TraceViewer` draw distributed traces — spans nested by parent on
one time axis, a keyboard tree, the critical path marked, in-flight spans drawn to a `now` that
`useTraceClock` advances. `TraceViewer replay` plays a finished trace back in real time — rows
fade in as spans start, bars grow to a playhead on a fixed axis — with play, pause, scrub and
speed; `useTraceReplay` and `replayTrace` do the same for a bare `TraceWaterfall`. The model is public and React-free: `buildTrace`, and
`parseTraceDocument` / `parseOtlpTrace` for OTLP/JSON and NDJSON. Nothing to change.

Observability (#407). `TimeRangeProvider` holds the window and hover cursor every view on a page
shares; `TimeRangePicker` picks presets and resets a zoom. Views that follow it, and work
standalone: `TimeSeriesChart` (crosshair, brush zoom), `LatencyHistogram`, `LatencyHeatmap`,
`LogViewer`, `FilterBar`, `ServiceMap`, `AlertList`, `IncidentTimeline`, `SeverityBadge`,
`FreshnessIndicator`, `IdChip`, with pure helpers in `lib/timeRange`, `lib/latency`, `lib/logs`,
`lib/filters`, `lib/serviceGraph`, `lib/severity` and `lib/ids`. The charts expose their visual
choices as props (`TIME_SERIES_VARIANTS` and friends) for evaluation in the chart lab (#418); expect
those props to change. `ObservabilityConsole` composes all of it. Nothing to change.

## 0.16.0

**The package is now `@rtkelly-labs/design-system`.** The repository moved to the
`rtkelly-labs` org, and npm can't move a scoped package, so 0.16.0 is the first
version under the new name. `@rtkelly13/design-system` stops at 0.12.0 and is
deprecated. Swap the dependency and rewrite imports from `@rtkelly13/design-system`
to `@rtkelly-labs/design-system`, including the CSS, token and terminal-theme
entry points. 0.13.0 to 0.15.0 were never published.

Five MDX figures: `SwatchCompare`, `MetricStrip`, `TokenTable`, `Decision` with `Option`, `TermGrid` with `Term`. Registered in `mdxComponents`.

## 0.15.0

Text on `sketch` is darker and heavier, and `text.muted` is lighter on `midnight`
(#372). `text.muted` is `#9d9db4` on midnight and `#5c5546` on sketch; `accent.quiet`
keeps the old values. Running text on a light level is drawn at weight 450, through a
new `--ds-ink-weight` property that any weight utility overrides. Nothing to change in
code. Re-baseline visual snapshots that show sketch text or muted text.

`check:contrast` reports APCA Lc beside each ratio. It is reported only and never fails
the gate.

## 0.13.0

This batch adds the focus-preserving Button pending state, shipped symbol coverage and
role-based typography. The package emits one file per module and supports imports from
Next.js Server Components. It ships ESM only; the migration notes follow below.

The applied documentation site and sample projects now share the Storybook deployment
under `/site`. Browser CI uses a pinned Playwright container, and accessibility tests
compare both theme-switching paths. Story selection remains in shadow mode.

The report package's 0.1.1 release admits both 0.12.x and 0.13.x design-system peers.

**ESM only.** The package is `"type": "module"` and ships one build: `dist/index.js` and one
`.js` file per module. The CommonJS build, `main` and `module` are gone, and `exports["."]` is
`{ types, default }`. No export was added or removed, and the CSS, token and terminal subpaths are
unchanged.

### You have to do something only if

- **You `require()` the package on Node older than 22.12.** That already failed on 0.12.0: the
  CommonJS build `require()`d `@microcharts/react`, which is ESM only, and Node before 22.12 throws
  `ERR_REQUIRE_ESM` on it. 22.12 is the first release that loads an ES module from `require()`.
  Upgrade Node, or use `import`. On 22.12+ `require('@rtkelly13/design-system')` returns the same
  module `import` does.
- **A tool of yours needs the package to be CommonJS** — Jest without ESM support, say. Run it in
  ESM mode, or move it to Vitest.
- **You deep-imported a file under `dist/`.** Nothing documented one, but `dist/index.mjs` and
  every `dist/**/*.mjs` are now `.js`. Import from the package root.

Bundlers (Vite, Next, webpack, esbuild) resolved the `import` condition already and see no change.

A field's `error` is described, not announced (#299). It was `role="alert"`, so a failed submit
read every invalid field on top of `ErrorSummary` taking focus. No export, prop or rendering
changed; only the `role` attribute is gone. This affects `Input`, `TextArea`, `Select`, `Checkbox`,
`Switch`, `RadioGroup` and `Fieldset`.

### You have to do something

- **A form that validates on submit should render `ErrorSummary`.** It takes focus and is the
  announcement. Each field's error stays in its control's `aria-describedby`, with `aria-invalid`,
  so it is read when a summary link moves focus to the field.
- **A form that validates inline or on blur, with no summary, is no longer announced.** Setting
  `error` on the focused field is silent until the reader returns to it. If the change needs to be
  heard, give the form one polite live region of its own and write the message into it. Do not
  put a live region on each field.
- **Tests that found a field error with `getByRole('alert')` will fail.** Find it by its text, or
  follow the control's `aria-describedby`.

## 0.12.0

New documentation visuals adapted from mdxcn: `ActivityGrid`, `GanttChart`,
`UptimeStrip`, `FlowDiagram`, `Timeline`, `TreeDiagram`, `ChangeSummary`, and
`BeforeAfter`. `Steps` and `Terminal` are available as unframed blocks. Wrap one
or more of them in `FigureFrame` when the content needs a shared caption and
border. Each adapted component links to its upstream source in its file header.

No mdxcn package dependency is required. Existing published components and
their props are unchanged.

## 0.11.0

`Select` themed on Base UI's select: the open list is painted by the Level, not the operating
system (#164). With it the last row of [`docs/capability-readiness.md`](./docs/capability-readiness.md)
is `ready`. Breaking only for `Select`: no export was added or removed, and the entry points,
dependencies and peer dependencies are the same as 0.10.0.

### You have to do something

- **`onChange(event)` is removed. Use `onValueChange(value: string)`.** It is called with the newly
  chosen option's `value` — a string, not a `ChangeEvent` — so `onChange={(e) => set(e.target.value)}`
  becomes `onValueChange={set}`. There is no alias and no shim.
- **`multiple` and `size` are removed.** `Select` chooses exactly one option from a closed list.
  Choosing several is `Checkbox`; showing a visible set is `RadioGroup`.
- **`value` and `defaultValue` are strings only.** `number` and `string[]` are no longer accepted.
  With neither given, the first enabled option is chosen, as on a native `<select>`; pass
  `placeholder` to start from nothing instead.
- **Options still come from `options`, never from children.** `children` is no longer part of
  `SelectProps` at all; `<option>` elements passed as children were never rendered and are now a
  type error. A row that cannot be chosen is `{ label, value, disabled: true }`.
- **The control is a button with `role="combobox"`, not a `<select>`.** `SelectProps` extends
  `HTMLAttributes<HTMLElement>` instead of `SelectHTMLAttributes<HTMLSelectElement>`, and the ref
  (`Select` now forwards one) is the trigger. The field label is no longer a `<label>`: it names the
  trigger by `aria-labelledby`, and clicking it focuses the trigger without opening the list.
  Tests that drove it with `fireEvent.change` on a `<select>` should find it with
  `getByRole('combobox', { name })`, open it, and choose a row by `getByRole('option', { name })`.
- **If you need the platform picker, pass `native`.** It renders the `<select>` element, with the
  same props and the same `onValueChange` — not the removed native API.
- **A `name` still submits.** Base UI keeps a hidden input under `name`, so `FormData` carries the
  chosen `value` as before. `form` and `autoComplete` are now explicit props.

### Rendering changed

- **The closed `Select` gains a chevron, and its open list is drawn from roles** — `surface.raised`
  rows, an accent fill on the highlighted row, an accent `>` on the chosen one. The
  `errorsummary-account-settings*` baselines move with it, and `select-*` rows are new.

## 0.10.0

The capability release: every row in [`docs/capability-readiness.md`](./docs/capability-readiness.md)
but *Choose one* is `ready`, so a site can be built without inventing its own interaction
behaviour. The themed `Select` that finishes that row is a breaking change and follows in 0.11.0.

### You have to do something

- **Nothing, for imports.** No export was removed or renamed; 120 were added. The entry points,
  `files`, runtime dependencies and peer dependencies are the same as 0.9.0.
- **If you pass `BlogPost` an `author` string other than the default name**, the card now shows that
  author — their own initials, no description — instead of the default author's initials and bio.
  Pass a `BlogAuthor` object (`name`, `initials`, `avatar`, `url`, `description`) to describe them,
  or `authorCard` to replace the card. Omitting `author` is unchanged.
- **If you pass `SaasLandingPage` `deployLog=""`**, the terminal preview is now hidden, as the prop
  always documented.

### Rendering changed

- **`Pagination` renders a numbered page list** rather than previous/next alone.
- **A `DataTable` with `pageSize` now paginates:** one page of rows, with `Pagination` beneath when
  there is more than one page. It also renders `caption`, row headers, `scope` and `aria-sort`.
- **Portalled surfaces follow a scoped `ThemeProvider`.** `Modal`, `AlertDialog`, `Drawer`, `Toast`,
  `Tooltip`, `Popover` and `Menu` rendered inside `<ThemeProvider scoped>` take that provider's Level,
  not the document's. Under an unscoped provider nothing changes.
- **`SaasLandingPage`** is now composed from the marketing sections. Its prices use the display
  face (they had fallen back to the system sans-serif), and its grids drop to one column below `md`
  instead of overflowing a phone's width.

### New

- **Forms:** `Checkbox`, `Switch`, `Fieldset` + `Legend`, `RadioGroup` + `Radio`, and
  `ErrorSummary` — a form-level summary that links to each invalid field and takes focus when it
  appears.
- **Feedback:** `Spinner`, `Skeleton`, `Progress`, `EmptyState`, and `ToastProvider` / `useToast`.
- **Overlays:** `Drawer`, `Tooltip`, `Popover` and `Menu`, all on Base UI.
- **Navigation:** `Tabs`, `SiteHeader` (skip link, breakpoint swap), `SiteNav` + `SiteNavItem`,
  `MobileNav` and `SiteFooter`, with `LinkProvider` / `SiteLink` to inject a router's link and its
  current-route test once. `DocsLinkProvider` keeps its API and now shares that context.
- **Layout:** `AppShell` with `AppSidebar`, `AppSidebarNav`, `AppTopbar` and `AppMain`.
- **Marketing:** `Hero`, `FeatureGrid` + `Feature`, `PricingGrid` + `PricingTier`, `CTASection`.
- **Reports:** `ReportDocument`, `ReportSection`, `ReportDetails`.
- **`BlogPost`:** `BlogAuthor` and the `authorCard` slot.

### Fixed

- `Input`, `TextArea` and `Select` merge a caller's `style` with the accent instead of losing it.
- `TextArea` and `Select` put their `id` on the control, so the label's `for` points at it and a
  click on the label focuses the field.
- `Card` forwards its ref.
## 0.9.0

`Modal` on Base UI's dialog, and the `AlertDialog` that had to ship with it.

### You have to do something

- **Nothing, if you only render `Modal`.** `ModalProps` is unchanged — `isOpen`, `onClose`,
  `title`, `children`, `footer`, `closeOnBackdropClick`, `className` all mean what they meant.
  `Modal` now also forwards a ref and spreads unrecognised props onto the dialog.
- **If you targeted `[data-slot="modal-backdrop"]` to position or size the dialog**, that element
  no longer wraps it. Base UI splits the one element into two: `modal-backdrop` is the dim,
  `modal-viewport` is the centring container and the dialog's parent. Styling the dim is unchanged;
  anything about layout moves to `modal-viewport`.
- **If you asserted `aria-modal` on the dialog**, it is gone, and not by omission. Base UI marks the
  portal's siblings `aria-hidden` instead — the mechanism `aria-modal` is a hint for, and the one
  screen readers implement consistently. Assert the sibling marking, not the attribute.
- **If you tested backdrop dismissal with `mouseDown` alone**, send a pointer sequence
  (`pointerdown` then `click`). Base UI confirms an outside press rather than acting on the first
  event, which is closer to what a browser sends.

### Rendering changed

- **`Modal` gains a backdrop element and a viewport element**, and fades both on open and close via
  `data-starting-style` / `data-ending-style`, at `--ds-duration-quick`. The enter/exit is
  suppressed under `prefers-reduced-motion`. `modal-*` baselines move.
- **Focus lands on the dialog, not on its close button.** Unchanged in effect from the hand-rolled
  version, but it is now a deliberate `initialFocus` rather than a side effect of a `tabIndex={-1}`
  container.

### New

- **`AlertDialog`** — destructive confirmation. Same surface as `Modal`, different dismissal
  contract: a backdrop press *cannot* close it, Escape can, and there is no `×`. `onConfirm` is
  separate from `onClose`, so the two answers never collapse into one handler.

### Deleted

- `Modal`'s hand-rolled focus trap, capture-phase `document` Escape listener, `body.style.overflow`
  scroll lock and focus-return ref. With them go three defects: Escape closing two stacked dialogs
  at once, a focus boundary computed once from the first and last focusable node, and a page behind
  the dialog that was never hidden from assistive technology. The scroll lock also no longer shifts
  the page by the scrollbar's width.

## 0.7.0

The primitive layer, and four new gates.

### You have to do something

- **`@base-ui/react` is a runtime dependency.** Nine packages, all MIT. `Input`, `TextArea` and
  `Select` are built on its `Field` instead of a hand-rolled `useField()`; the props are unchanged.
  It is now the *only* permitted primitive library — rule 4 in `AGENTS.md` — which bars `radix-ui`
  and anything depending on it, `cmdk` included.
- **`BracketText` no longer accepts `accent="white"`.** Omit `accent` for the default ink. It was an
  appearance name in a component API, which ADR 0001 exists to prevent, and it outlived the hue
  vocabulary #138 removed because the union named it explicitly.
- **`AdminNavItem.icon` and `AdminStatusBadge.icon` take a component, not an element** —
  `LayoutDashboard`, never `<LayoutDashboard size={18} />`. Size travels as a `className`. This
  matches `PageHeader`, `StatCard` and `DocsHeader`, and it is what stopped Storybook's source
  generator throwing on those stories.

### Rendering changed

- **Code blocks are `text.primary`, not `intent.success`.** Every code block rendered in the
  "this worked" green, contradicting the `--tw-prose-pre-code` mapping eleven lines above it.
  6.02:1 → 13.63:1 on `sketch`.
- **`Modal` is above the docs header.** It was `z-50` against the header's `z-index: 60`, so a
  dialog painted *under* the page chrome it covers. Both now read the `--ds-layer-*` scale.
- **Three touch-device affordances stopped being dimmed.** `.docs-anchor-link`,
  `.docs-codeblock-copy` and `.docs-sidebar-link-static` addressed `text.muted` instead of an
  `opacity` on `text.primary` — 3.45:1 and 2.64:1 on `sketch`, permanently, on every touch device.
  `opacity` changes the foreground *after* `check:contrast` reads it.

### New

- **`Swatch` and `SwatchGroup`** — the package can draw its own palette outside a story file.
- `accentFillClass()`, joining `accentTextClass()` / `accentFocusClass()` / `accentHoverEdgeClass()`.
  All four accent-to-class maps are now one, in `lib/accentClasses`.
- **Four gates**: `check:doc-snippets` (props and level names in documentation code fences against
  `api/index.d.ts`), `check:component-docs` (every component carries a JSDoc — a ratchet at 18),
  plus `motion.transitions` and `motion.keyframes` claims in `check:docs`.
- `docs/deterministic-rendering.md` — the three switches that decide whether a capture reproduces.
  `scoped` is the one that does the work; `persist={false} followSystem={false}` look like the
  determinism controls and are redundant under it.
- `docs/research.md` — the outside reading, and what each idea changed here.
- Interaction baselines: `button-hover`, `button-pressed`, `input-keyboard-focus`. The focus one is
  the assertion `focus-ring.test.ts` says it cannot make.

### Fixed

- The keyboard focus ring survives on `Input`, `TextArea`, `Tag`, `Modal` and `CodeTabs` —
  `focus:outline-none` at (0,2,0) was beating the global `:focus-visible` at (0,1,0).
- `DocsHeader` and `AdminDashboardLayout` render without a `ThemeProvider` instead of throwing.
- `SectionContainer` merges a caller's `className` instead of appending it, so a conflicting
  utility now wins.
- `accent.quiet` is audited as a fill. 220 contrast pairs → 222.
- The README's integration snippet passed a prop that does not exist.

### Also in this release, landed after 0.6.0 published

Terminal schemes, and the second axis.

- **Terminal / ANSI ships.** `terminal/rtk-{midnight,sketch}.{itermcolors,windows-terminal.json,alacritty.toml,ghostty.conf}` — eight files, exported and packed. Four encodings of one fan-out, which is why terminal was the cheapest Target left.
- `pnpm ansi:build` / `ansi:check`. The check is **slot coverage plus a committed fixture diff** — the two gates ADR 0001 says a fan-out map requires, since a wrong map emits confidently: a terminal renders an unfilled slot as the foreground rather than erroring.
- `ANSI_SLOTS`, `SLOTS`, `ansiScheme` are public. The fan-out is data, so it is unit-tested.
- `allowImportingTsExtensions` in `tsconfig.json`, so a module can be imported by both `tsc` and a plain `.mjs` emitter without a workaround.

The second axis. Geometry and time are declared for the first time; ADRs 0001–0004 are accepted.

- **`Medium`** — `web`, `video`, `graphic`. A unit system and a time base, chosen at build time
  by which artifact is being emitted, where a Level is chosen at runtime. **No token varies on
  both axes.** `src/theme/media.ts`.
- `theme.css` carries exactly one Medium, `web`: `--ds-space-*`, `--ds-type-*`,
  `--ds-leading-*`, `--ds-weight-*`, `--ds-stroke-*`, `--ds-elev-*`, `--ds-radius-*`,
  `--ds-duration-*`, `--ds-ease`, `--ds-layer-*`, `--ds-focus-*`. 274 → 336 properties.
- **Prefixes do not collide across axes.** `--ds-text-*` is ink and `--ds-type-*` is size;
  `--ds-border-*` is colour and `--ds-stroke-*` is width. Renamed before shipping, not after.
- **Radius is a token, not a reset.** `*, *::before, *::after { border-radius: 0 !important }`
  is gone; Tailwind's whole radius scale is redefined to the Medium's value, so `rounded-lg` is
  square without this package touching a consumer's document. Closes #54.
- **The contrast floor is Medium-keyed.** `pnpm check:contrast` defaults to the web floors;
  `--medium=video` enforces the stricter frame ones, which the current palette does **not**
  clear — deliberately, since no video artifact is emitted yet.
- `video` is not the web scaled: its type steps are its own and its motion is whole frames.
  `graphic` has no time base at all.

## 0.6.0

The hue vocabulary is gone from the component API. Nothing addresses a colour by
its appearance any more.

- `LegacyAccent`, `brutalistTokens`, and the `--color-brutalist-*`,
  `--color-black` and `--color-white` compat aliases are **deleted**. 540
  emitted custom properties down to 250.
- `accent` / `variant` props take Roles only: `primary`, `secondary`,
  `tertiary`, `quiet` and the four intents. `cyan` → `primary`,
  `yellow` → `secondary`, `pink` → `tertiary`, `green` → `success`.
- Tailwind utilities: `bg-brutalist-cyan` → `bg-accent-primary`,
  `text-brutalist-pink` → `text-accent-tertiary`,
  `text-brutalist-yellow` → `text-accent-secondary`,
  `text-brutalist-neonGreen` → `text-intent-success`.
- CSS variables: `var(--brutalist-cyan)` → `var(--ds-accent-primary)`. Do not
  keep a hue-named fallback — it will be a dark value applied on a light theme.
- `PageHeaderAccent`, `CardAccent`, `TagAccent` deleted; use `AccentToken`.
- **Added** a glow per role — `--shadow-glow-accent-tertiary` and friends —
  because the compat layer's `glow-cyan` / `glow-pink` / `glow-orange` had no
  role-named equivalent. `shadow-glow-cyan` → `shadow-glow-accent-primary`,
  `shadow-glow-pink` → `shadow-glow-accent-tertiary`,
  `shadow-glow-orange` → `shadow-glow-accent-secondary`. Hard shadows were
  already role-named; the glows being hue-only was a symptom of the layer being
  removed.

## 0.5.0

Two themes, and a colour vocabulary underneath the semantic one.

- `THEME_LEVELS` is `['midnight', 'sketch']`. `dim`, `bright` and `white` are
  gone, and so is `levelsByPolarity`. `dim` → `midnight`;
  `bright` / `white` → `sketch`.
- `palette` and `paletteBright` — ten Hues per theme, gated at 5.5:1. Components
  address Roles; a Hue in component code is a defect.
- `accentHue` / `intentHue` declare which Hue each Role is, and
  `check:contrast` asserts they agree.
- `FIXED_COLOURS` — Level-invariant `black`, `white`, `transparent`.
- Design Tokens Format Module export at `tokens/palette.<level>.tokens.json`,
  OKLCH with an sRGB hex fallback.
- Themes are selected with `[data-theme="…"]`. A consumer applying them as a
  class only will match no theme block at all.
