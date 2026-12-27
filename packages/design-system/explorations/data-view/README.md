# Table search and paging: a prototype

A working proposal for `Pagination`, `FilterBar` and the state `DataTable` shares with them (#345, #347). It is not exported or shipped, and it is built on the package's own source.

    npx vite --config explorations/data-view/vite.config.mts
    npx vitest run --config explorations/data-view/vitest.config.mts
    npx tsc -p explorations/data-view/tsconfig.json

| File | What it is | Where it would go |
|---|---|---|
| `query.ts` | reads typed words into conditions, writes them back as text, and applies them. Pure | `src/lib` |
| `suggest.ts` | what the list offers while typing, with counts. Pure | `src/lib` |
| `QueryBox.tsx` | the box, on Base UI's `Autocomplete` | replaces `FilterBar` |
| `mix.ts` | which parts are loud on each kind of page, and the page written as code | docs |
| `LoudPager.tsx`, `profile.ts` | the loud foot, whose bars are one value for each page | the strong weight of `TablePager` |
| `Pager.tsx` | the quiet strip of pages, and the foot of a table | `Pagination`, and a new `TablePager` |
| `DataView.tsx` | the state, and the parts that show it: `DataSearch`, `DataMenu`, `DataCount`, `DataRows`, `DataPager`. Each takes a `weight`, or follows the view | `src/components` |
| `rows.ts`, `main.tsx` | the sample data and the page that explains it | stories |

Known gaps:

- A strong table breaks two rules in DESIGN.md: table headers are never strong (§6), and figures do not go in a hero (§10). It needs an exception, or it stays an experiment.
- While the list is open Base UI marks the chips `aria-hidden`, and axe reports `aria-hidden-focus`. Tab closes the list before focus moves, so nobody lands on a hidden control, but the a11y suite would fail on that story as it stands.
- The rules read English only, and the words to skip (`run`, `runs`) belong to the sample rather than to the rules.
- Dates are in UTC and weeks start on Monday.
