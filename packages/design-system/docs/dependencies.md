# Dependencies

**Parent:** [`AGENTS.md`](../AGENTS.md)

How a dependency earns its place, and the ones held back on purpose.

---

## Licences

`pnpm check:licences` gates every **shipped** package — `dependencies` and what they pull in —
against `licenses.baseline.json`.

**Default-deny by construction.** The baseline lists every package and the licence it had when it
was recorded, so a package that is not in it fails whatever its licence says. That is the failure
mode worth guarding: not any particular licence being wrong, but a dependency arriving unrecorded
and a later bump changing it silently.

The gate landed because `@base-ui/react` put nine packages into the shipped scope in one commit.
They were resolved by hand and found to be MIT, which was the right answer by the wrong mechanism.

| Licence | Why it is allowed |
|---|---|
| MIT | Permissive, no attribution burden at runtime |
| ISC | Functionally MIT; the OSI treats them as equivalent |
| OFL-1.1 | The SIL Open Font Licence — fonts only, and self-hosting is what it is for |
| Apache-2.0 | Permissive with a patent grant. Depending on it is not redistributing it, and this repo has depended on TypeScript under exactly these terms since day one |
| 0BSD, BSD-*| Permissive |
| Unlicense | Public-domain-equivalent dedication; no conditions at all |
| MIT and ISC | Permissive dual-licence combining MIT and ISC |

When the change is intended: `pnpm licences:update`, and commit the baseline — **the diff is the
licence change under review**, the contract the type surface had before it became evidence for Diffra (the `api` part).

devDependencies are out of scope: they are not redistributed. The other half of the licence
question — third-party material that is *vendored* rather than depended on — is
[`reference-material.md`](./reference-material.md).


## 📦 Dependencies

Dependencies are fine. **Undocumented ones are not.** Every entry in
`package.json` must have a reason recorded in `MANIFEST` in
`scripts/check-deps.mjs`, and `pnpm deps:list` prints the table.

`pnpm check:deps` runs two things, because no single tool covers this:

- **`knip`** answers *is it used* — unused packages, unlisted imports,
  unresolved specifiers. It is the standard tool for that and worth more than
  anything hand-rolled.
- **`scripts/check-deps.mjs`** answers *is it justified, and in the right
  place*: a package with no `MANIFEST` entry fails, a `MANIFEST` entry with no
  package fails, and the declared section must match the reason's `kind`.

Three things it catches that knip structurally cannot:

1. **Shipped source importing a devDependency.** That publishes a package which
   breaks on install. `src/stories/**` and `src/**/*.test.ts(x)` are excluded
   from "shipped", since those files sit under `src/` but are unreachable from
   `src/index.ts` — which is why Storybook and Vitest are legitimately
   devDependencies despite being imported from inside `src/`.
2. **The CSS contract.** `styles.css` does `@import "tailwindcss"` and
   `prose.css` does `@plugin "@tailwindcss/typography"`. Both resolve from the
   *consumer's* `node_modules` at their build time, so both are real
   dependencies — but knip does not parse at-rules and reported the typography
   plugin as unused. It is in `ignoreDependencies` for that reason, and this
   check covers it instead. Adding a package to `ignoreDependencies` without a
   corresponding CSS reference is how that exemption gets abused.
3. **Shipped CSS missing from the `exports` map.** `prose.css` was built into
   `dist/`, its own header told consumers to import it, and the map never
   declared it — so following the documentation produced a resolution error. The
   check found that on its first run.

### Duplicate exports, gated

`pnpm knip` used to report duplicate exports: every component had both a named
and a `default` export, while `src/index.ts` uses `export *`, which does not
forward defaults, and the `exports` map has no deep paths — so every one of them
was unreachable from any consumer. There were **27**, not the 28 recorded here
before; no component ever imported another's default either.

All 27 are deleted, and the emitted `dist/index.d.ts` came out byte-identical
before and after, which is the proof they were dead rather than an argument that
they should have been. `duplicates` is now part of the gated `knip` run in
`check:deps`, so a `default` export cannot come back alongside a named one
without failing CI.

If a deep import path is ever wanted, that is an `exports` map change and a
deliberate API decision — not a reason to reintroduce a default nothing can
reach.

---

## 💰 What They Cost, and Whether It Is Worth It

The figures below were measured when each dependency was added or changed. They are a record of the judgement, not kept current: size is no longer gated, and per-PR size reporting (for example in Diffra) is not built yet.

**A runtime dependency has to load from an ES module.** `dist/` is ESM only, and without a bundler
— the report CLI, a Vitest consumer, plain `node` — Node's own loader runs it, including the named
imports it takes from each dependency. Every current dependency loads that way; the consumer probe
on the ESM-only PR imported the whole root in plain Node 22, 24 and 25. A CommonJS-only package
works only if Node can find its named exports statically, so before adding one, check
`node --input-type=module -e "import { name } from 'pkg'"` rather than trusting a bundler that
would paper over it.

**Marginal, not standalone.** Packages that share internals cannot have their standalone weights
added up. `@visx/grid` is 9.6 KB alone and 0.3 KB once `@visx/axis` is already present. The
verdicts argue from the marginal figure, because that is the one that answers "what would
removing this give back".

### The verdicts

| Package | Marginal | The judgement |
|---|---|---|
| `@base-ui/react` | 88.1 KB | **Keep, and it gets cheaper per component.** The largest single line — but rule 4 makes it the one interaction-primitive layer, and each surface it adds is priced against the parts already paid for. That was *not* marginal-zero for every entry point, as this row once predicted: `Drawer` (#241) was, because it is the dialog `Modal` already pays for, but `Toast` (#243) measured +17.3 KB gzip. About half of that is `@floating-ui/*` and Base UI's anchored-positioning code, which the toast entry point pulls in for its anchored `Positioner` whether or not a toast is ever anchored — the same code `Tooltip`, `Popover` and `Menu` (#166) need, so it is prepaid rather than wasted. #166 then measured **+24.2 KB gzip** for the three together — less than the +37.7 KB their separate prices sum to (`tooltip` +10.2, `popover` +9.3, `menu` +18.2, each over `main` with `Toast`), because they share the floating store, the focus manager and the dismissal hooks between them. Prepaid was therefore not free: each entry point still brings its own store, trigger and interaction hooks — hover and delay for the tooltip, list navigation and typeahead for the menu. `menu` is the dear one, and it is the one the *Context actions* row needs. `Select` (#164) then measured **+9.3 KB gzip** for `@base-ui/react/select` (78.8 → 88.1 KB): the anchored positioning and floating store were already paid for by `Toast`, `Tooltip`, `Popover` and `Menu`, so this is the select entry point's own code — less than the +12.6 KB the same entry point measured over the `main` before #166, when only `Toast` had paid for positioning. It is what the *Choose one* row needs, and a hand-rolled listbox is what rule 4 exists to prevent. |
| `@tanstack/react-table` + `@tanstack/react-virtual` | 13.8 + 7.1 KB | **Keep, and note who pays.** 21 KB reaches only `DataTable`, and a consumer who never imports it never pays. That is the shape a dependency should have: expensive, optional, and confined to the one component that needs it. |
| `tailwind-variants` | 12.8 KB | **Keep, but this is the one to watch.** It is confined to a single file, `src/lib/recipe.ts` — and that file is on the path of *every* component, so unlike the charting stack this is the one cost a consumer cannot decline. 12.8 KB is a lot for class composition, and most of it is the class-merging engine rather than the variant API. The wrapper and its deliberate absence from the published `.d.ts` exist precisely so it can be swapped without a breaking change; that escape hatch is now load-bearing rather than theoretical. |
| `@visx/*` | 29.9 KB | **Keep as a family, judge as a family.** Seven packages, one decision, and the per-package figures are misleading in isolation. It is chart-only and fully tree-shaken away from consumers who import no charts, so it costs the system nothing it does not ask for. The 4.2 KB rise with #407 is `@visx/scale` bringing its log and time scales for the latency and time-series charts. |
| `@microcharts/react` | 1.9 KB | **Keep.** A second rendering engine is a real cost in concepts, but ADR 0005 already argues that boundary, and 1.9 KB is not where that argument turns. |

---

## 📌 Dependencies Held Back on Purpose

### Chart rendering engines

The chart layer deliberately has two rendering engines with non-overlapping jobs. `@visx/*`
handles composed/responsive SVG geometry; `@microcharts/react` handles fixed-size, word-sized KPI
indicators such as `BulletChart`. Neither is an interaction primitive: Base UI remains the only
library that owns focus, popup, or keyboard behavior. See [ADR 0005](./adr/0005-chart-rendering-engines.md)
before adding another chart engine or moving a component between them.

Anything here is **pinned below latest for a reason**. Check this list before
"just bumping it", and delete the row if you clear the blocker.

| Package      | Held at  | Latest | Why, and what unblocks it |
| ------------ | -------- | ------ | ------------------------- |
| `typescript` | `^6.0.3` | 7.1.2 | `typescript-eslint`, `react-docgen-typescript` and about twenty of our own scripts read the compiler API that ended with 6. Types are already checked and written by 7: see below. |
| `tailwind-variants` | `^3.3.1` | 4.2.2 | 4 brings its own class merger. It agrees with 3 on every class string here and on all but 59 of 11.4 million pairs, and is right about those. But configured as `recipe.ts` needs it, the file goes from 13.9 to 28.3 KB gzipped, and every component loads that file. The move itself is one import, from `tailwind-variants/config`. Unblocked by a smaller configured build, or by something in 4 worth the size. |
| `@axe-core/playwright` | `^4.13.0`, locked at 4.13.0 | 4.14.1 | 4.14 reports `label-content-name-mismatch` on `TraceWaterfall`, `TraceViewer`, `RunTree`, `LogViewer`, `ServiceMap` and `ObservabilityConsole`. Unblocked by fixing those names, in the change that moves it. |
| `playwright`, `@playwright/test` | `^1.62.1`, locked at 1.62.1 | 1.66.1 | The version has to match the render image that every rendering job pins by digest, and a new browser redraws everything. A change of its own, with nothing else in it. |
| `@tanstack/react-table` | `^8.21.3` | 9.3.8 | 9 has a new API. `DataTable` has to be rewritten for it. |
| `jsdom` | `^30.0.1` | 31.3.0 | 15 unit tests fail on 31. |
| `pdfjs-dist` | `6.3.289`, exactly | 6.5.438 | The report's print tests read which font drew each character from the PDF. 6.5 gives its own names (`g_d0_f1`) for the fonts, so every cell fails. Those tests skip without Playwright's Chromium, so a local pass can mean they did not run. |

### What TypeScript 7 does here

TypeScript 7 is installed beside 6 as `@typescript/native` (`npm:typescript@^7.1.2`), the name `typescript-eslint`
expects for it too. It does two jobs in this package:

- **`pnpm typecheck`**, in about a seventh of the time. The script calls the compiler by path rather than as
  `tsc`, because both packages install a `tsc` and which one lands in `node_modules/.bin` is not something to rely on.
- **The declarations in `dist/`**. `scripts/build-types.mjs` has 7 check the published source and emit it, and
  `rolldown-plugin-dts` bundles the result into `dist/index.d.ts`. `tsup` still writes the JavaScript. Its own
  declaration step works only on 6, and the whole build took half as much processor time again with it. The plugin names the
  versions of 7 it reads (`~7.1.0` today), so 7.2 waits for it.

`packages/design-system-report` has no other use for 6, so there `typescript` is 7.

Consumers can be on either. The declarations mean the same to both, checked with `bundler`, `node16` and `nodenext`
resolution. Do not rely on the order of a union in them: it is the compiler's own, and 6 and 7 differ.

### What still needs TypeScript 6

`import ts from 'typescript'` gives only the version on 7. Its new API is under `typescript/sync`,
`typescript/async` and `typescript/ast`, and each tool has to move to it. Run on 7.1.2:

| | On 7 | Wait for |
|---|---|---|
| `typescript-eslint` 8.79 | Stops with "does not support TS 7.0". Its experimental backend uses 7 for type information, but needs 6 beside it, and no rule here asks for types | [typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940): a release whose `typescript` peer allows 7. `eslint-plugin-storybook` and `eslint-plugin-tailwindcss` then have to take it up |
| `react-docgen-typescript` 2.4 (`apps/site`) | The site's `generate` script crashes | A release that reads the new API, or the site taking its props from Storybook's extractor, which does |
| Our scripts and tests, and three in `apps/samples` | Crash on the first `ts.` | Nothing: when the two above are clear, they can import the same API from `@typescript/typescript6` |
| `tsup` 9 declarations | Stops with an error | Not needed any more |
| Storybook 11.1, `knip`, Vitest, `next build` | Work. The components manifest is the same, byte for byte | |

So `typescript` moves to 7 here when `typescript-eslint` does. `apps/site` also waits for its props.
