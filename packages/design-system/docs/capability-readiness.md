# Capability readiness — the 1.0 matrix

The canonical answer to *"is the system complete?"* ([#237](https://github.com/rtkelly-labs/design-system/issues/237)).

A component count cannot answer that question: the package had thirty-odd exports and still no way
to express a checkbox. What a consumer actually asks is **can I build this site without inventing
foundational interaction behaviour?** — so this file has one row per **capability**, not per
component.

This is the current source of truth for readiness, and the file 1.0 is measured against.
[`surface-readiness.md`](./surface-readiness.md) is the earlier, surface-by-surface assessment. It is
kept as history, apart from its status-tag table, which is still live.

## The 1.0 criterion

**No foundational capability is `absent`.**

Every row below is foundational. `partial` rows do not block 1.0 by themselves, but each names the
issue that finishes it, and none may be quietly left `partial` without one.

## Statuses

Three, and only three. A fourth would mean "nearly", and "nearly" is what this file exists to stop.

| Status | Means |
|---|---|
| `ready` | A consumer composes existing exports. No local CSS, no invented behaviour. |
| `partial` | Exists, but is missing something a normal site needs. **Must name an open issue.** |
| `absent` | No system answer. **Must name an open issue.** |

A row moves in the same PR that moves it — the PR that lands `Tooltip` edits the *Explain an
icon/control* row. A row is `ready` only against what is on `main`, never against an open branch.

## The matrix

Assessed against `main` after #271 (`Pagination`); *Notify* moved to `ready` with #243, *Display
records* with #245, *Context actions*, *Explain an icon/control* and *Show contextual content*
with #166, *Application layout* with #247, *Primary site navigation*, *Mobile
navigation* and *General site layout* with #246, *Long-form content* with #250, *Validation* with
#50, *Marketing* with #248, *Choose one* with #164 (`Select`'s list painted by the palette, with
`native` kept for the platform picker), and *System & error pages* with #251.

| Capability | System answer | Status | Issue |
|---|---|---|---|
| Navigate somewhere | `Button` with `href` (renders `<a>`); inline links styled by `Prose` | `ready` | |
| Primary site navigation | `SiteNav` + `SiteNavItem` — groups open in `Menu`; the current page comes from the consumer's route via `LinkProvider` | `ready` | |
| Mobile navigation | `MobileNav` — the same `SiteNavItem`s in a left `Drawer` | `ready` | |
| Context actions | `Menu` — items, a radio group, a separator; `ContextMenu` — the same, on a right click or a long press | `ready` | |
| Switch sections | `Tabs` | `ready` | |
| Give files | `FileDrop` — choose or drop; `StagedFiles` — what is waiting, being sent, sent or failed; `useFileDrop` for a whole page | `ready` | |
| Explain an icon/control | `Tooltip` | `ready` | |
| Show contextual content | `Popover` | `ready` | |
| Enter text | `Input` / `TextArea` | `ready` | |
| Give a colour | `ColorField`; `nearestColors` for the token nearest to one | `ready` | |
| Choose one | `Select` / `RadioGroup` | `ready` | |
| Choose how to see something | `SegmentedControl` | `ready` | |
| Choose many | `Checkbox` | `ready` | |
| Toggle state | `Switch` | `ready` | |
| Group fields | `Fieldset` + `Legend` | `ready` | |
| Submit an action | `Button` — `pending` while a request is in flight: keeps focus, `aria-disabled`, refuses a second submit; `disabled` has its own treatment | `ready` | |
| Confirm a destructive action | `AlertDialog` | `ready` | |
| Display a modal workflow | `Modal` | `ready` | |
| Show an off-canvas panel | `Drawer` | `ready` | |
| Notify | `NoteBlock` + `ToastProvider` / `useToast` | `ready` | |
| Loading | `Spinner` / `Skeleton` | `ready` | |
| Progress | `Progress` | `ready` | |
| No content | `EmptyState` | `ready` | |
| System & error pages | `NotFoundPage` / `ServerErrorPage`; maintenance, offline and unauthorized as `StatusPage` recipes — each inside the site chrome or `standalone` | `ready` | |
| Validation | field `error` + `ErrorSummary` — links to each invalid field, focus moves to the summary when it appears; a field error is described, not announced | `ready` | |
| Paginate | `Pagination` — numbered pages, callback or `href` mode | `ready` | |
| Display records | `Table` / `DataTable` — sorting, virtualisation, `caption`, row headers | `ready` | |
| Display metrics | `StatCard` and the chart family | `ready` | |
| Long-form content | `Prose` / `BlogPost` — the author card from a `BlogAuthor` (name, initials, `Avatar`, link, description) or the `authorCard` slot | `ready` | |
| Documentation | the docs system (`DocsLayout`, `CodeTabs`, …) | `ready` | |
| Marketing | `Hero`, `FeatureGrid` + `Feature`, `PricingGrid` + `PricingTier`, `CTASection` — `SaasLandingPage` is one composition of them | `ready` | |
| Application layout | `AppShell` + `AppSidebar` / `AppSidebarNav` / `AppTopbar` / `AppMain` — sidebar off-canvas in a `Drawer` below desktop width; `SaaS/AdminDashboard` composes two unrelated admins on it | `ready` | |
| Application layout, navigation hidden | `IndexShell` + `ShellPage` / `ShellPageTitle` / `ShellPanel` — one corner control opens an index of every destination; at desktop width a page gets a bar only when it passes `context` to keep on screen, and below it always; a page adds its own entries, actions and content to the index with a `ShellPanel` ([`DESIGN.md` §10](../../../DESIGN.md)) | `ready` | |
| General site layout | `SiteHeader` (skip link, breakpoint swap to `MobileNav`) / `SiteFooter` | `ready` | |

### Review a change

Added with the `review/` family, for Diffra, the first consumer that reached for them: a report
that compares a candidate with a trusted baseline and has to say what changed, by how much, from
what, and — only when a policy ran — whether that is acceptable. Every row is static-safe, so a
`ds-report` document can use all of them with no client script.

| Capability | System answer | Status | Issue |
|---|---|---|---|
| State the outcome | `VerdictBand` — an Assessment outcome, or `none` for a report that carries no verdict | `ready` | |
| Name a status | `StatusMark` — the outcome, Delta, Evidence and trust vocabularies; a fixed glyph and word, colour repeating them | `ready` | |
| Show where it came from | `ProvenanceStrip` — subject, baseline role and commit, digest, trust, comparator | `ready` | |
| Show what it was compared with | `ComparisonPoint` — the change, the commit it was held against and why that one, and any commits passed over for having no record | `ready` | |
| Show a measured change | `DeltaValue` — before → after, signed change, unit, declared direction as success or danger colour (noise and undirected stay neutral), new / gone / ÷0 | `ready` | |
| Count a change | `ChangeCount` + `ChangeBar` — `delta` roles, one shared scale | `ready` | |
| Index changed files | `ChangeIndex` — groups, then files, each linking to its diff | `ready` | |
| Read a line diff | `DiffView` + `parseUnifiedDiff` — hunks, two gutters, sign column, `delta` grounds, folds as `<details>` | `ready` | |
| Compare keyed records | `KeyedDiff` — one row per stable identity, so a signature change is one change | `ready` | |
| Comment on a line | `DiffView` line `comments` — pinned under the line, readable at phone width | `ready` | |
| Move through a long review | none: filter and `j`/`k` need script, and a report has none | `absent` | #455 |
| Show a trend against a baseline | `Sparkline`, with no baseline rule or candidate point | `partial` | #456 |
| Compare images | `BeforeAfter` pairs measurements; no overlay, blink, wipe or heatmap | `partial` | #457 |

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

## The proof: account flows

`SaaS/Account Flows` ([#252](https://github.com/rtkelly-labs/design-system/issues/252)) composes four
flows — sign in, create an account, reset a password, account settings inside `AppShell` — from the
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

## What is deliberately not a row

A capability earns a row when a consumer reaches for it, not because another design system has a
component for it.

- **Domain components** — `ProductCard`, `Calendar`, `Player` — are not rows. They compose
  capabilities; they are not one.
- **Not yet asked for:** date picker, carousel, OTP input, tree view, resizable panels,
  menubar, rich-text controls.

These are **absent from the table, not marked `absent` in it**. The difference matters: an `absent`
row blocks 1.0; a missing row is a statement that nobody needs it yet. Adding one is a proposal,
made the way any row change is — in a PR, with the consumer that reached for it.
