# Capability readiness — the 1.0 matrix

The canonical answer to *"is the system complete?"* ([#237](https://github.com/rtkelly-labs/design-system/issues/237)).

A component count cannot answer that question: the package had thirty-odd exports and still no way
to express a checkbox. What a consumer actually asks is **can I build this site without inventing
foundational interaction behaviour?** — so this file has one row per **capability**, not per
component.

This is the current source of truth for readiness, and the file 1.0 is measured against.
[`surface-readiness.md`](./surface-readiness.md) is the earlier, surface-by-surface assessment. It is
kept as history, apart from its status-tag table, which is still live.

**63 capabilities: 55 `ready`, 7 `partial`, 1 `absent`. An app outside this repository uses 19 of them.**

Read both halves of that. `ready` is a claim about the component: it is built, tested and gated. It
is not a claim that anyone has built with it, and for most rows nobody has. Two more things this
file does so that it cannot flatter itself: a row that is missing something says what, and
[what is not built](#what-is-not-built) is counted against two lists written by other people,
whether or not anyone has asked.

## The 1.0 criterion

**No foundational capability is `absent`.**

Every row in the first table is foundational. `partial` rows do not block 1.0 by themselves, but
none may be quietly left `partial` without saying what is missing.

## Statuses

Three, and only three. A fourth would mean "nearly", and "nearly" is what this file exists to stop.

| Status | Means |
|---|---|
| `ready` | A consumer composes existing exports. No local CSS, no invented behaviour. |
| `partial` | Exists, but is missing something a normal site needs. **Must say what is missing**, and name the open issue, or `none filed`. |
| `absent` | No system answer. **Must name an open issue.** |

A row moves in the same PR that moves it — the PR that lands `Tooltip` edits the *Explain an
icon/control* row. A row is `ready` only against what is on `main`, never against an open branch.

**Used by** names the apps outside this repository that import a component of the row from the
package, on their default branch. The docs site and samples here do not count: they are written to
show the component off. Counted on 2026-12-28 in the four apps that depend on the package: `blog`
(which is still on 0.7), `rig`, `docs`, and one private app. `src/readiness.test.ts` keeps the
statuses, the names and the totals true to the tables; it cannot see other repositories, so the
column is as good as its date.

## The matrix

| Capability | System answer | Status | Used by | Issue |
|---|---|---|---|---|
| Navigate somewhere | `Button` with `href` (renders `<a>`); inline links styled by `Prose`. **Missing:** a text link outside `Prose` | `partial` | `blog`, `rig`, a private app | #300 |
| Primary site navigation | `SiteNav` + `SiteNavItem` — groups open in `Menu`; the current page comes from the consumer's route via `LinkProvider` | `ready` | no one yet | |
| Mobile navigation | `MobileNav` — the same `SiteNavItem`s in a left `Drawer` | `ready` | no one yet | |
| Context actions | `Menu` — items, a radio group, a separator; `ContextMenu` — the same, on a right click or a long press | `ready` | no one yet | |
| Switch sections | `Tabs` | `ready` | no one yet | |
| Give files | `FileDrop` — choose or drop; `StagedFiles` — what is waiting, being sent, sent or failed; `useFileDrop` for a whole page | `ready` | no one yet | |
| Explain an icon/control | `Tooltip` | `ready` | `rig` | |
| Show contextual content | `Popover` | `ready` | `rig` | |
| Enter text | `Input` / `TextArea` | `ready` | `rig` | |
| Give a colour | `ColorField`; `nearestColors` for the token nearest to one | `ready` | no one yet | |
| Choose one | `Select` / `RadioGroup` | `ready` | `rig` (`Select`) | |
| Choose how to see something | `SegmentedControl` | `ready` | no one yet | |
| Choose many | `Checkbox` | `ready` | no one yet | |
| Toggle state | `Switch` | `ready` | no one yet | |
| Group fields | `Fieldset` + `Legend` | `ready` | no one yet | |
| Submit an action | `Button` — `pending` while a request is in flight: keeps focus, `aria-disabled`, refuses a second submit; `disabled` has its own treatment | `ready` | `blog`, `rig`, a private app | |
| Confirm a destructive action | `AlertDialog` | `ready` | `rig` | |
| Display a modal workflow | `Modal` | `ready` | no one yet | |
| Show an off-canvas panel | `Drawer` | `ready` | `docs` (inside `DocsLayout`) | |
| Notify | `NoteBlock` + `ToastProvider` / `useToast` | `ready` | `blog` (`NoteBlock`), `rig` | |
| Loading | `Spinner` / `Skeleton` | `ready` | `rig` (`Spinner`) | |
| Progress | `Progress` | `ready` | `rig` | |
| No content | `EmptyState` | `ready` | `rig` | |
| System & error pages | `NotFoundPage` / `ServerErrorPage`; maintenance, offline and unauthorized as `StatusPage` recipes — each inside the site chrome or `standalone` | `ready` | no one yet | |
| Validation | field `error` + `ErrorSummary` — links to each invalid field, focus moves to the summary when it appears; a field error is described, not announced | `ready` | no one yet | |
| Paginate | `Pagination` — numbered pages, callback or `href` mode; `TablePagination` — the foot of a table, with the rows shown, the page size and a page to go to | `ready` | `blog` | |
| Display records | `Table` / `DataTable` — sorting, virtualisation, `caption`, row headers. **Missing:** a header that stays in view, and hiding or resizing columns | `partial` | `blog`, `rig`, `docs` | #347 |
| Display metrics | `StatCard` and the chart family | `ready` | `rig`, a private app (`StatCard`; the charts, no one) | |
| Long-form content | `Prose` / `BlogPost` — the author card from a `BlogAuthor` (name, initials, `Avatar`, link, description) or the `authorCard` slot | `ready` | `rig` (`Prose`) | |
| Documentation | the docs system (`DocsLayout`, `CodeTabs`, …) | `ready` | `docs` | |
| Marketing | `Hero`, `FeatureGrid` + `Feature`, `PricingGrid` + `PricingTier`, `CTASection` — `SaasLandingPage` is one composition of them | `ready` | no one yet | |
| Application layout | `IndexShell` + `ShellPage` / `ShellPageTitle` / `ShellPanel` — one corner control opens an index of every destination, as a list or as tiles (`menu="launcher"`, with `live` figures on them and one coloured by `highlight`), and `dock` keeps a few pages under the bottom edge for a mouse; at desktop width a page gets a bar only when it passes `context` to keep on screen, and below it always; `SaaS/AdminDashboard` composes two unrelated admins on it; a page adds its own entries, actions and content to the index with a `ShellPanel` ([`DESIGN.md` §10](../../../DESIGN.md)) | `ready` | no one yet | |
| General site layout | `SiteHeader` (skip link, breakpoint swap to `MobileNav`) / `SiteFooter` | `ready` | no one yet | |
| Find one of many, or several | `Combobox` / `MultiCombobox` — typing narrows the list, which can be in groups; `onSearch` for options fetched as you type | `ready` | no one yet | |
| Pick a day | `DatePicker` — typed in the browser's date field or picked from a calendar; `min`, `max` and days ruled out. **Missing:** a range of days, a time | `partial` | no one yet | none filed |
| Set a number by feel | `Slider` / `RangeSlider` | `ready` | no one yet | |
| Open and close sections | `Accordion` + `AccordionItem` — closed text stays findable in the page | `ready` | no one yet | |
| Browse things inside things | `TreeView` — one tab stop, one item chosen. **Missing:** choosing several, children fetched on opening, windowing for thousands of rows | `partial` | no one yet | #346 |
| Find and run a command | `CommandPalette` — grouped commands found by typing; the consumer binds the key. **Missing:** the parts #158 asks for, to compose one from children | `partial` | no one yet | #158 |
| Choose a theme | with the reader's accessibility settings — in `DocsHeader` and `IndexShell` already, and `A11yMenu` for any other header | `ready` | `docs` (inside `DocsHeader`) | |
| Select rows | `DataTable` with `selectedKeys` and `onSelectionChange` — by key, so it survives a sort and a page change; a row can refuse and say why | `ready` | `rig` | |

### Review a change

Added with the `review/` family, for Diffra, which does not use them yet: a report
that compares a candidate with a trusted baseline and has to say what changed, by how much, from
what, and — only when a policy ran — whether that is acceptable. Every row is static-safe, so a
`ds-report` document can use all of them with no client script.

| Capability | System answer | Status | Used by | Issue |
|---|---|---|---|---|
| State the outcome | `VerdictBand` — an Assessment outcome, or `none` for a report that carries no verdict | `ready` | no one yet | |
| Name a status | `StatusMark` — the outcome, Delta, Evidence and trust vocabularies; a fixed glyph and word, colour repeating them | `ready` | no one yet | |
| Show where it came from | `ProvenanceStrip` — subject, baseline role and commit, digest, trust, comparator | `ready` | no one yet | |
| Show what it was compared with | `ComparisonPoint` — the change, the commit it was held against and why that one, and any commits passed over for having no record | `ready` | no one yet | |
| Show a measured change | `DeltaValue` — before → after, signed change, unit, declared direction as success or danger colour (noise and undirected stay neutral), new / gone / ÷0 | `ready` | no one yet | |
| Count a change | `ChangeCount` + `ChangeBar` — `delta` roles, one shared scale | `ready` | no one yet | |
| Index changed files | `ChangeIndex` — groups, then files, each linking to its diff | `ready` | no one yet | |
| Read a line diff | `DiffView` + `parseUnifiedDiff` — hunks, two gutters, sign column, `delta` grounds, folds as `<details>` | `ready` | no one yet | |
| Compare keyed records | `KeyedDiff` — one row per stable identity, so a signature change is one change | `ready` | no one yet | |
| Comment on a line | `DiffView` line `comments` — pinned under the line, readable at phone width | `ready` | no one yet | |
| Move through a long review | none: filter and `j`/`k` need script, and a report has none | `absent` | — | #455 |
| Show a trend against a baseline | `Sparkline`, with no baseline rule or candidate point | `partial` | no one yet | #456 |
| Compare images | `BeforeAfter` pairs measurements; no overlay, blink, wipe or heatmap | `partial` | no one yet | #457 |

`ReviewReportPage` and `PullRequestPage` compose the rows above into the two pages a developer
tool needs — the report a comparison emits, and a pull request under review — the way
`SaasLandingPage` composes the marketing rows. They are compositions, not rows.

Edges step down from the verdict, using the system's own lighter shapes rather than a 2px box on
everything: the `VerdictBand` is the one object that takes a strong border and an offset shadow,
once it or a container sets `data-weight="strong"`; a file's diff and a comment are 1px `border.default` frames; provenance, figures, tables, the file index and
the checks list are ruled — one strong rule above, hairlines between — with no box, as `Table`'s
`quiet` and `index` appearances are; a caveat is a left stripe on a sunken well; and a status mark
is a hairline. Twenty bordered boxes in a column reads as noise; one reads as the point.

The colours are the `delta` role group, not `intent`: an added line is not a success and a
removed one is not a danger. `intent` appears only where a status is reported — `StatusMark`
and `VerdictBand` — and of the comparison words only `invalid` takes it.

Two rows are additions to the table #237 proposed, each because a landed component made the
capability separable: *Group fields* (the half of #239 that is not radio-specific — a set of
checkboxes or an address block wants the same group label, description and error) and *Show an
off-canvas panel* (`Drawer`, #241, which *Mobile navigation* composes but does not exhaust).

### Inspect code

For a tool that draws a codebase and has to lead from the drawing to the source. What a drawing may
use a dash and a colour for is in [ADR 0019](./adr/0019-architecture-drawings.md).

| Capability | System answer | Status | Used by | Issue |
|---|---|---|---|---|
| See what uses what | `DependencyCircle` — up to about a hundred things, grouped, with the two directions of each listed | `ready` | no one yet | |
| Read source, and point at a line | `CodeView` — the file's own line numbers, excerpts, marks with a note; highlighting is brought as tokens | `ready` | no one yet | |
| Find every use of a name | `ReferenceList` — the lines themselves, by file, folding, counted; the caller does the search | `ready` | no one yet |  |
| Read the code behind a link | `DependencyLink` — both directions, with their lines; `DependencyCircle` asks for one with `onLinkSelect` | `ready` | no one yet |  |
| Say what a name is | `SymbolCard` — beside a drawing or a list; `SymbolPopover` — from the name itself, on a press | `ready` | no one yet |  |
| Walk from one thing to what it touches | `DependencyNeighbours` — one step each way, readable however large the graph is | `ready` | no one yet |  |
| See where in many files something is | `FileStrips` — bars on one scale, with marks for places and findings | `ready` | no one yet |  |
| Check that layers keep their rule | `DependencyLayers` — down only, or only to the next; what breaks it is drawn and listed | `ready` | no one yet |  |
| Find where work gets hard | `ScatterChart` — size against how often a file changes; any two measures | `ready` | no one yet |  |

## The proof: account flows

`SaaS/Account Flows` ([#252](https://github.com/rtkelly-labs/design-system/issues/252)) composes four
flows — sign in, create an account, reset a password, account settings inside `IndexShell` — from the
rows above, and `tests/a11y.spec.ts` completes each one from the keyboard. It is the check that the
form rows are `ready` together and not only one at a time. What it found:

- **Fixed:** a disabled `Button` and a disabled `Input` / `TextArea` rendered exactly like enabled
  ones. Both now wear the sunken, muted treatment `Select` already had.
- **Composed from utilities, with no system answer:** a heading for the top of a form panel
  (`PageTitle` and `PageHeader` are page-scale), and an inline text link outside `Prose`.
  Not blocking: both are typography over roles, not invented behaviour.
  [#300](https://github.com/rtkelly-labs/design-system/issues/300).
- **Fixed:** every field error was `role="alert"`, so a failed submit announced each invalid field
  on top of `ErrorSummary` taking focus. Field errors are no longer live regions. The summary is
  announced, and each field's error is read as its control's description when a summary link lands
  there. `tests/a11y.spec.ts` asserts that after each failed submit.
  [#299](https://github.com/rtkelly-labs/design-system/issues/299).

## What is not built

This section used to list the controls nobody had asked for in one sentence, and leave them out of
every count. Someone choosing a system needs to know what is not here, asked for or not.

So here are two lists that other people wrote, whole: the patterns of the
[ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/), and the components of
[Base UI](https://base-ui.com/react/overview/quick-start), which most of this package is built on.
Nothing below blocks 1.0 unless it has a row above. Where the answer is a stand-in, it is named.

### ARIA patterns

| Pattern | Here |
|---|---|
| Accordion | `Accordion` |
| Alert | `NoteBlock`, `ToastProvider` |
| Alert and message dialogs | `AlertDialog` |
| Breadcrumb | `Breadcrumbs` |
| Button | `Button` |
| Carousel | **Not built** |
| Checkbox | `Checkbox` |
| Combobox | `Combobox`, `MultiCombobox` |
| Dialog (modal) | `Modal`, `Drawer` |
| Disclosure | `Accordion` with one item |
| Feed | **Not built** |
| Grid | **Not built.** `DataTable` is a table: its cells cannot be moved between or edited (#347) |
| Landmarks | `SiteHeader`, `SiteFooter`, `IndexShell` |
| Link | `Button` with `href`, `Prose`. **Not built:** a text link outside `Prose` (#300) |
| Listbox | inside `Select`, `Combobox` and `MultiCombobox`. **Not built** open on the page |
| Menu and menubar | `Menu`, `ContextMenu`. **Not built:** a menubar |
| Menu button | `Menu` |
| Meter | `Gauge` |
| Radio group | `RadioGroup` |
| Slider | `Slider` |
| Slider (multi-thumb) | `RangeSlider` |
| Spinbutton | **Not built.** `Input` with `type="number"` |
| Switch | `Switch` |
| Table | `Table`, `DataTable` |
| Tabs | `Tabs` |
| Toolbar | `Toolbar` |
| Tooltip | `Tooltip` |
| Tree view | `TreeView` |
| Treegrid | **Not built.** `RunTree`, for the agents of a run only |
| Window splitter | **Not built** |

### Base UI components

| Component | Here |
|---|---|
| accordion | `Accordion` |
| alert-dialog | `AlertDialog` |
| autocomplete | `CommandPalette`, for commands. **Not built** as a field: `Input` takes a `list`, which is the browser's own suggestions |
| avatar | `Avatar` |
| button | `Button` |
| checkbox | `Checkbox` |
| checkbox-group | `Fieldset` round `Checkbox`es. **Not built:** one box that ticks them all, outside `DataTable` |
| collapsible | `Accordion` with one item |
| combobox | `Combobox`, `MultiCombobox` |
| context-menu | `ContextMenu` |
| dialog | `Modal` |
| drawer | `Drawer` |
| field | built into every field |
| fieldset | `Fieldset` |
| form | a plain `<form>`, with `ErrorSummary` |
| input | `Input` |
| listbox | inside `Select` and `Combobox`. **Not built** open on the page, or for choosing several |
| menu | `Menu` |
| menubar | **Not built** |
| meter | `Gauge` |
| navigation-menu | `SiteNav` |
| number-field | **Not built.** `Input` with `type="number"` has the browser's own buttons |
| otp-field | **Not built.** `Input` with `autoComplete="one-time-code"` |
| password-field | **Not built.** `Input` with `type="password"`, which has no button to show what was typed |
| popover | `Popover` |
| preview-card | **Not built.** `Popover`, on a press and not on hover |
| progress | `Progress` |
| radio, radio-group | `RadioGroup` |
| scroll-area | **Not built.** The browser's own scrollbars, on purpose |
| select | `Select` |
| separator | `Divider` |
| slider | `Slider`, `RangeSlider` |
| switch | `Switch` |
| tabs | `Tabs` |
| toast | `ToastProvider` |
| toggle | **Not built** alone. `Switch`, or `SegmentedControl` for a choice |
| toggle-group | `SegmentedControl`, one of a few. **Not built:** several of a few |
| toolbar | `Toolbar` |
| tooltip | `Tooltip` |

### On neither list, and not built

| To | Instead |
|---|---|
| Pick a range of days | two `DatePicker`s; `TimeRangePicker` is for a span that ends now |
| Pick a time of day | `Input` with `type="time"` |
| Work through a list from the keyboard, as in an inbox | #432 |
| Rich text | bring an editor |
| Move things by dragging | nothing; Base UI has nothing either |
| A calendar of events | `apps/site` has a sample; it is not a component |
| A form in steps | `Pipeline` shows steps, and holds no form |
| A picture viewer | nothing |

**Domain components** — a product card, a player — are not on any list here. They compose
capabilities; they are not one.

Building one of these moves it to a row in [the matrix](#the-matrix), in the same PR.
