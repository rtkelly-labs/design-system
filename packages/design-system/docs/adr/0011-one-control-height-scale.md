---
status: accepted
---

# Controls share one height scale, and a row shares one centre line

Sits on [`0004`](./0004-two-axes-level-and-medium.md): the scale is geometry, so it lives on
the Medium axis, in `src/theme/media.ts`, and never varies by Level. Its check follows
[`0008`](./0008-application-shapes.md) and [`0009`](./0009-no-golden-images.md): it compares
elements rendered in the same run, and commits no image.

## Context

Controls were designed one at a time, and each sized itself its own way. Put two search fields, a
button and a label on one line and nothing lined up:

| Control | How it was sized | Height (`md`, computed) |
|---|---|---|
| `Button` `xs` | `h-7` | 28px |
| `Button` `icon` / `icon-touch` | `h-8` / `h-10` | 32px / 40px |
| `Button` `sm` / `md` / `lg` | `py-2` / `py-3` / `py-4` + line + 2px edges | 40 / 52 / 64px |
| `Input`, `Select` | `py-2.5` + 20px line + 2px edges | 44px |
| `Pagination` | `py-3` + line + edges | 52px |
| `TimeRangePicker` presets | `py-1` + 16px line + 1px edges | 26px |
| `FilterBar` | `py-1.5` + its chips | ~38px |

No two of the defaults agreed: a default `Button` beside a default `Input` was 52px against 44px. A
consumer could only align them by overriding classes, and the sample applications did, each
differently.

## Decision

**Every inline control takes its height from one scale, and the scale is a token.**

1. **Four steps on the Medium axis**: `xs` 28px, `sm` 32px, `md` 40px, `lg` 48px on `web`, each
   with its inset, type size, line height and glyph size (`MEDIA_DEFINITIONS.web.control`). They
   reach CSS as `--ds-control-<step>-{height,inset,size,leading,glyph}`, and Tailwind as
   `h-control-*`, `min-h-control-*`, `w-control-*`, `min-w-control-*`, `px-control-*`,
   `text-control-*` and `size-control-*-glyph`. `video` and `graphic` answer the same four in their
   own units.
2. **A control is a fixed border-box height with its content centred.** Never vertical padding:
   padding plus a line height plus a border is three numbers that each control picks for itself,
   and they only agree by coincidence. The edge is inside the height.
3. **Every inline control offers every step, and defaults to `md`** (since 0012, to its
   container's step, which is `md` outside any container). `Button` (and its icon
   squares: `icon-xs`, `icon`, `icon-touch`, `icon-lg`), `Input`, `Select`, `TimeRangePicker`.
   `FilterBar` and `Pagination` sit on `md` (since 0012, on their container's step). Two controls
   that are not told a size agree.
4. **A row picks one step.** Mixing steps on one line is a misalignment by construction, and the
   check reports it as one. *Who* picks it — the container, with a control's `size` as an
   override — is [`0012`](./0012-the-container-owns-composition.md).
5. **A label beside a control sits on its centre line** (`labelPlacement="beside"`); a label
   above stays above, in a stacked form, and the controls below it bottom-align at one height.
   Marks — `Badge`, `Tag`, a `Checkbox` or `Switch` — keep their own sizes and centre on the line.

## How it is held

- **`Control rows`** in `tests/visual.spec.ts` measures every `data-control-row` in
  `Foundations/Control Rows` in a real browser: in each line every control has the same border-box
  height, the same centre and the same type size, every mark sits on that centre, and each
  control's label is centred in it — to half a pixel. Rows the sample applications write with
  mixed sizes are reproduced verbatim and must be *flagged*, so the check cannot pass by measuring
  nothing. The measurements are attached as JSON.
- **`src/controlScale.test.tsx`** asserts, without a browser, that every control at every step
  carries `h-control-<step>` and no vertical padding or off-scale height.
- **`src/lib/recipe.test.ts`** asserts that every control utility a component writes is backed by
  a key `theme.css` emits in the namespace Tailwind reads it from, and that the class merger
  treats the steps as sizes (without that, `text-control-md` was read as a colour and dropped).
- **`media.test.ts`** asserts the steps rise, sit on the 4px grid, and fit their line and two edges.

## Consequences

- Breaking at `md`: `Button` 52 → 40px, `Input` and `Select` 44 → 40px (their type 14 → 16px),
  `Pagination` 52 → 40px; `Button` `sm` 40 → 32px and `lg` 64 → 48px. Pre-1.0, no shims.
- `md` is below WCAG 2.5.5's 44px (AAA); it clears 2.5.8's 24px (AA) at every step. A touch-first
  surface takes `lg` or `icon-lg`.
- `Tabs`, `Menu` items, `SiteNav` and the in-cell controls of `DataTable` are not on the scale yet
  (since then, `Tabs` is: a tab takes its container's step).
  A tab strip is not a control on a line, but a row that puts a button beside one (the editor
  sample's panel header) still misaligns, and the check flags it.
- A new inline control owes a `data-slot` in `CONTROL_SLOTS` (`tests/control-rows.ts`) and a row
  in the control-row stories.
