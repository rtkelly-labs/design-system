# Small charts for data

Six chart parts for tables, cards and reports. They know nothing about runs or paging. Not exported from the package.

| Part | Question | Modes |
| --- | --- | --- |
| `Plot` | How did it go, in a cell? | `bars`, `line`, `range`, `heat`, `events`, `spans` |
| `Strips` | How do several things move together? | Read, move something, mark a stretch, or both. Own or shared scale. Quiet or strong |
| `Distribution` | How are the values of one number or date spread? | `bars`, `cumulative`, `rank`, `box`. Linear or log. Against another set. A range filter |
| `ShareBar` | How does a whole divide? | One bar or several. Tall or thin. Full width or by total. Lined up on a middle part |
| `RankedBars` | Which are the biggest, or changed most? | Value or change. Against a mark. Filter. Folds after `most` |
| `ColumnSummary` | What is in this column? | `header` or `card`. It picks the drawing from the column type |

- `measure.ts` cuts values into bars and puts them into words. It has no React in it.
- `tones.ts` holds two slate versions of sketch's greys, and `Papers.tsx` shows them beside today's. Not in the theme yet.
- `Explorer.tsx`, `main.tsx` and `page.tsx` are the demo. The sample runs come from `../data-view/rows.ts` and are made up.
- `../data-view/PagerChart.tsx` is `Strips` with a page as the thing that moves.

From `packages/design-system`:

```bash
npx vite build --config explorations/charts/vite.config.mts
npx vitest run --config explorations/data-view/vitest.config.mts   # both explorations
npx tsc -p explorations/charts/tsconfig.json
```

Known gaps: `Distribution` and `ColumnSummary` count raw values in the browser, so a large table needs a way to pass counted ones. `Plot` draws its own geometry, and the package's charts use a chart library for that (ADR 0005). Decide which before it moves into `src`.
