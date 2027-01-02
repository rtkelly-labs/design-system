---
name: design-system-usage
description: >
  Build pages and components against @umbound/design-system (React + Tailwind 4
  system). Activate when importing from @umbound/design-system,
  theming with its Level ladder, or using DataTable, SlideDeck, ThemeProvider.
  Covers the token rules, the single-primitive-library rule, and the component
  surfaces an agent cannot discover from code alone.
metadata:
  type: core
  version: '1.0'
---

# Using @umbound/design-system

React-only. Import components and the `cn`/`recipe` helpers from the package
root; styles ship as one stylesheet you must import once:

```tsx no-check
import '@umbound/design-system/styles.css';
```

```tsx
import { Button, DataTable, ThemeProvider } from '@umbound/design-system';
```

## Which chart

Pick by what the rows hold, then by what the chart should say. The guide
`Choosing a chart` on the docs site does it with your own rows, and prints the code.

| The rows | Component |
| --- | --- |
| One number for each name | `BarChart`, longest first |
| A number for each pair of names, four or fewer of one | `BarChart` with `series`, and `stacked` when they add up |
| A number for each pair of names, more of both | `HeatGrid` |
| Many numbers for each name | `BoxPlot`, with `shape` for two middles or a dot for each |
| Two numbers for each name, such as before and after | `DumbbellChart` for how far apart, `SlopeChart` for who crossed whom |
| Steps that add up to a total | `WaterfallChart` |
| How many are left after each step | `FunnelChart` |
| How much goes from each name to another | `SankeyChart`, up to about thirty flows |
| Parts of a whole, more than twenty or in groups | `Treemap` |
| Many numbers and no names | `LatencyHistogram` |
| Two numbers each | `ScatterChart`, with `grouped` from a few hundred, and `size` for a third number |
| Three or more numbers each | `HeatGrid` with `correlations(measures)` and `scale="diverging"` |
| A number for each moment | `TimeSeriesChart`, or `Sparkline` inside a card or a row |
| A number for each day, over weeks | `CalendarGrid` |
| Who is ahead at each moment | `RankChart` |
| Many numbers for each moment | `LatencyHeatmap` |
| A value and its target | `BulletChart`, or `Gauge` inside a line of text |

- Series with an order of their own, such as `Low` to `High`, take
  `colorStrategy="ordered"` on `BarChart`. Give them in that order, or in
  `seriesOrder` where a name does not have them all.
- `trend` on `ScatterChart` draws the line that most points are near, and says so
  when there is none. It does not say that one is the reason for the other.
- `usual` on a series of `TimeSeriesChart` is a band for what is usual.
  `usualRange(points)` works it out from the days before, and
  `usualRange(points, { every: 7 * 86_400_000 })` from the weeks.
- Where a few values are far above the rest, `HeatGrid` takes `scale="quantile"`.
- Past four series, colours cannot all be told apart. Use `emphasis`, or another chart.

## Non-negotiables

1. **Never hardcode colours.** Colours are addressed by role via Tailwind
   utilities generated from the token ladder: `bg-surface-raised`,
   `text-content-primary`, `border-edge-strong`, `text-intent-danger`. Hue
   names (`cyan`, `zinc-500`, hex literals) fail the repo's own lint gate.
2. **Theme via `ThemeProvider` + `data-theme`.** The system ships Levels
   (theme rungs); a page declares one Level and components inherit.
3. **One primitive library.** Interaction primitives come from Base UI; the
   only other runtime engines permitted are TanStack headless engines
   (table/virtual/hotkeys). Do not add Radix, shadcn, MUI, or Chakra
   alongside — focus-management collisions are the reason.
4. **Place a part, never restyle one.** Selecting a `data-slot` to place or size a part is
   fine. Its colour, edge, type and padding come from a prop, and so does a smaller button.
   Of the `--ds-*` variables, set only `--ds-role-*`, `--ds-font-*`, `--ds-weight-*`,
   `--ds-word-*`, `--ds-focus-color` and `--ds-focus-offset`.
5. **Run `pnpm exec ds-lint src` before you finish.** It finds breaks of 1 and 4, and says what
   to write instead. Fix the finding. Never add to the exceptions file unless asked to.

## Icons

Import them from the package: `CloseIcon`, `CheckIcon`, `SearchIcon`. They are Material Symbols,
Sharp, at weight 400. Do not add another icon package and do not type `×` or `✓`. Leave `size` out
and the icon follows its text; on its own it is `sm` 16, `md` 20, `lg` 24, `xl` 32 or `2xl` 40.
`CloseIcon` closes, `CheckIcon` is chosen, passed or done, `FailedIcon` is failed, `HandIcon` waits on a
person, `WarningIcon` warns and `ErrorIcon` heads a message about danger.

When the one you need is missing, draw it with `drawIcon(name, path)`:

1. Write only the centre lines of the strokes, on a 24px grid. Weight, ends and colour are given.
2. Whole numbers from 3 to 21. Straight lines at 0, 45 or 90 degrees. A curve is a whole circle.
3. Draw the object with about as many lines as its neighbours, no two closer than 2px.
4. Assert `iconProblems(path)` is empty, then render it at 16px beside `WorkflowIcon`,
   `NetworkIcon` and `TerminalIcon`, look at the picture, and redraw it if it stands out.

```tsx
import { drawIcon } from '@umbound/design-system';

export const PlugIcon = drawIcon('Plug', 'M8 3v6M16 3v6M5 9h14v6H5zM12 15v6');
```

## DataTable

`columns` + `data` (`Column<T>[]`, or TanStack definitions typed
`DataTableColumnDef<T>[]`), or pass a fully controlled `table` from TanStack
Table 9's `useTable` — never both. A table made from `columns` sorts and
pages; for filtering or anything else TanStack does, register the feature on
your own `table`. `pageSize`
attaches pagination; `virtualize` windows the body instead; without either,
every row is mounted.

The semantics are the component's, not TanStack's: every header has
`scope="col"`, the sorted column's header has `aria-sort`, each sortable
header is a native `<button>`, a `rowHeader` column (`meta.rowHeader` on a
`DataTableColumnDef`) renders `<th scope="row">`, and a windowed body reports the full
dataset through `aria-rowcount` / `aria-rowindex`. Pass `caption` to say what
the table is a table of — it becomes the table's accessible name.

`onSelectionChange` with `selectedKeys` adds a column of checkboxes. Pass a
`keyExtractor`, or the selection follows a row's position and not the row.
`isRowSelectable` can refuse a row and give the reason.

## Which field

One of a few that fit on screen: `RadioGroup`. One of up to about fifteen:
`Select`. More than that: `Combobox`, which holds only one of its options, or
`MultiCombobox` for several; both take `onSearch` for options a server finds. A
day: `DatePicker`, which takes and gives `YYYY-MM-DD` text, never a `Date`;
`DateTimePicker` adds a time, and `DateRangePicker` takes two days. A
number where near enough is good enough: `Slider`; an exact one: `Input` with
`type="number"`. Questions where an answer decides the next one: `Wizard`, one
to a step; it holds no state, and the steps with an `answer` are the way back.
`CommandPalette` runs commands and is not a form field, and it
binds no key: open it from your own `⌘K` handler and from a button.

## SlideDeck keyboard

Deck bindings live in the exported `SLIDE_DECK_HOTKEYS` table (←/→/Space page,
F fullscreen, N notes when any slide has them). A focused control keeps the
keys it uses: Space presses a button, arrows move a slider. `chrome={false}`
disables the bindings entirely — a page owning its keyboard should pass it.

## Common mistakes

- **Wrong:** styling components with a second CSS-in-JS layer or Tailwind
  config overrides. **Correct:** compose classes with the exported `cn`
  (`tailwind-merge` based); variants go through `recipe`.
- **Wrong:** rendering `DataTable` with thousands of rows and no `pageSize`.
  **Correct:** paginate or `virtualize` — the default mounts every row.
- **Wrong:** assuming the package themes itself. **Correct:** wrap the app in
  `ThemeProvider` (or set `data-theme` on a root element) — unstyled
  tokens resolve to nothing.

## API discovery

The published type surface is the package's `dist/index.d.ts` — every export,
prop and token type. Do not invent props; if it is not in the `.d.ts`, it does
not exist.
