# 🎨 @rtkelly-labs/design-system

The foundational visual design system for **ryankelly.dev** and every personal surface that has
to look like it. **Chalk on slate, ink on paper**: two themes, `slate` and `sketch`, each drawn on
its own terms, with square corners, hard lines and very little emphasis. The manifesto and every design
rule are in [`DESIGN.md`](https://github.com/rtkelly-labs/design-system/blob/main/DESIGN.md).

## This is a multi-surface system, and that is the foundational decision

**A colour originates exactly once**, as a literal in
[`src/theme/levels.ts`](./src/theme/levels.ts). Every consumable form is *generated* from it
and verified against it in CI. Nothing else may hold a colour literal — not a website, not a
video composition, not a graphic generator, not an editor theme.

| Surface | Form | State |
|---|---|---|
| **Websites** | Tailwind v4 tokens via generated `theme.css` | ships today |
| **Design tokens** | `tokens/palette.<level>.tokens.json`, DTCG 2025.10, OKLCH | ships today |
| **Developer themes** | VS Code · Zed · Shiki · Neovim · JetBrains, and a terminal's 16 ANSI slots | designed, blocked on a hue vocabulary |
| **Graphics** | generated diagrams, charts, ASCII-art panels | forked in the consumer — to be reclaimed |
| **Video** | Remotion frames at 1080p, where a 16px web type scale is wrong | groundwork only |

Two decisions carry this, and they are worth reading before changing anything about colour:

- [**ADR 0002 — One source of colour decisions, many emitted surfaces**](./docs/adr/0002-one-source-many-emitted-surfaces.md).
  The root decision. Why per-surface palettes, manual ports and a runtime theming service were
  all rejected, and why the source is TypeScript rather than JSON.
- [**ADR 0003 — Two Levels, each independently authored**](./docs/adr/0003-two-levels-independently-authored.md).
  `slate` and `sketch`, neither derived from the other. Neither is named for its polarity,
  which is what keeps `Polarity` a real declared property.
- [**ADR 0001 — Hues are declared below Roles**](./docs/adr/0001-hues-declared-below-roles.md).
  Components address a colour by its **job** (`accent.primary`), never its appearance (`cyan`).
  But a terminal has sixteen positions named by colour and no concept of a keyword — so a hue
  vocabulary is declared *underneath* the role vocabulary. Half the surfaces above cannot exist
  without it.

[`docs/theme-taxonomy.md`](./docs/theme-taxonomy.md) is the full matrix: what every Level must
declare, which target needs which group, what is generated, and which gate covers each.

Published to the public **npm registry** as `@rtkelly-labs/design-system` (via npm trusted publishing and staged publishing: CI stages a version, a maintainer approves it with 2FA — see `.github/workflows/publish-package.yml`).

**📖 Browse it: [design-system.ryankelly.dev](https://design-system.ryankelly.dev)** — the
full Storybook, with the blog's own Storybook composed into the sidebar. Unreleased work
lands at [preview.design-system.ryankelly.dev](https://preview.design-system.ryankelly.dev)
(the `preview` branch). Domains are declared in `rtkelly13/shared-utilities` at
[`infra/vercel/`](https://github.com/rtkelly13/shared-utilities/tree/main/infra/vercel);
see [AGENTS.md](./AGENTS.md#-hosted-storybook).

---

## Documentation figures

`FigureFrame` supplies a caption and border. The visual components do not create
their own frame, so related views can share one. For example:

```tsx
import { FigureFrame, Timeline, UptimeStrip } from '@rtkelly-labs/design-system';

<FigureFrame title="Service incident">
	<Timeline events={[{ date: '14:02', label: 'Latency rose' }, { date: '14:11', label: 'Rolled back' }]} />
	<UptimeStrip days="ok degraded down ok" />
</FigureFrame>
```

Use `ActivityGrid` for dated counts such as commits or blog posts, and
`GanttChart` for work with start and end dates. `CommitGraph` draws commits, or
a stack of pull requests, with their branches. `FlowDiagram`, `TreeDiagram`,
`ChangeSummary`, and `BeforeAfter` cover relationships and comparisons.
`SwatchCompare`, `TokenTable`, and `MetricStrip` are measured comparisons, and
`TermGrid` is a glossary. `TypeSpecimen` shows every type role as it is drawn
where you put it. `Decision` is a standalone documentation block, not a
figure renderer. `Steps` and `TerminalOutput` remain documentation blocks. See
[ADR 0006](./docs/adr/0006-document-visual-taxonomy.md) for the naming rules.

These components are adapted from [mdxcn](https://github.com/keshav-exe/mdxcn)
as source code, not imported from an mdxcn npm package. Every adapted component
links to its upstream source in the file header. See the
[license and attribution](./docs/attributions/mdxcn.md).

---

## 📸 Visual Layer — no golden images

Nothing is asserted against a committed image ([ADR 0009](./docs/adr/0009-no-golden-images.md)).
The reference is [`docs/visual-regression.md`](./docs/visual-regression.md).

- **Before and after, on every PR**: `pr-evidence.yml` renders the PR's merge base and its head in the
  same pinned Playwright image and posts each changed story as before/after/diff. It gates nothing,
  and nothing is ever re-baselined.
- **The asserted stories** are three tables in `tests/visual.spec.ts`: `CASES` (desktop),
  `MOBILE_CASES` (narrow viewport) and `INTERACTIONS` (hover, focus and open states). The a11y suite,
  the edge hierarchy and PR evidence enrol from them, and `pnpm check:visual-coverage` requires every
  component to have one or a stated reason.
- **Baseline-free checks** run in CI as `pnpm test:visual`: claims proved by comparing renders taken
  in the same run, such as an application shape being independent of its content.
- **Colour** is gated by arithmetic (`pnpm check:contrast`), never by pixels.

```bash
pnpm test:visual        # the baseline-free checks
pnpm evidence:render    # the screenshot cases: writes images, compares none
```

---

## 📦 Installation & Prerelease Testing

### Stable Release

```bash
pnpm add @rtkelly-labs/design-system
```

No registry configuration needed — it's a public npm package.

**ESM only, Node 22 or later.** The package is `"type": "module"` with one build. Bundlers
(Vite, Next, webpack, esbuild) and `import` need nothing. `require('@rtkelly-labs/design-system')`
works on Node 22.12+, which loads ES modules from `require()`; a toolchain that needs the package
to be CommonJS (Jest without ESM support, for one) does not. Server components can import it
directly — see [`docs/api-surface.md`](./docs/api-surface.md) for which components render on the
server.

### Dev Prerelease Testing

Comment `/publish-dev` on a Pull Request and CI stages that branch as
`<version>-dev.<pr>.<short-sha>` under the `dev` dist-tag, then comments the stage id on the
PR. A staged version is not installable until a maintainer approves it with 2FA
(`npm stage approve <stage-id>`, or the Staged Packages tab on npmjs.com). After that:

```bash
pnpm add @rtkelly-labs/design-system@dev          # latest dev build
pnpm view @rtkelly-labs/design-system dist-tags   # exact versions per PR
```

---

## ⚡ Usage & Setup

### 1. Import Stylesheet & Theme Provider

In your app entrypoint (`_app.tsx`, `main.tsx`, or `layout.tsx`):

```tsx
import '@rtkelly-labs/design-system/styles.css';
import { ThemeProvider, Button, Card, PageTitle, Badge, Divider } from '@rtkelly-labs/design-system';

export function App() {
  return (
    <ThemeProvider defaultLevel="slate">
      <main style={{ padding: '2rem' }}>
        <PageTitle subtitle="Foundation Design System Surface">
          [ MY APPLICATION ]
        </PageTitle>

        <Card>
          <Badge accent="primary">v1.2.0 ACTIVE</Badge>
          <p style={{ margin: '1rem 0' }}>
            One UI surface shared across all projects.
          </p>
          <Button variant="tertiary">
            EXECUTE ACTION
          </Button>
        </Card>

        {/* The mark follows the level's polarity: a terminal rule on the dark
            rungs, a hand-ruled pencil dash on the light ones. */}
        <Divider />
      </main>
    </ThemeProvider>
  );
}
```

---

### 2. Tailwind CSS v4 token contract

Import the theme contract in your CSS entrypoint. It ships the `@theme` tokens,
one `[data-theme]` block per level, the per-level and polarity variants, and an
`@source` directive — that last one is load-bearing, because Tailwind v4 skips
`node_modules` during content detection and would otherwise generate none of the
utilities the compiled components use:

```css
@import "tailwindcss";
@import "@rtkelly-labs/design-system/theme.css";
```

`theme.css` is **generated** from `src/theme/levels.ts`, which is the single place
any level name or colour is written.

**Stricter surface (opt-in).** Import
`@rtkelly-labs/design-system/theme.strict.css` instead to remove Tailwind's default colour,
font-family, radius and shadow namespaces before the system aliases are declared. `bg-slate-*`,
`text-indigo-*`, `font-serif` and `shadow-lg` then emit no rules, while the system surface
(`bg-surface-raised`, `shadow-hard-sm`, `bg-palette-*`, zero-radius `rounded-sm`…`rounded-4xl`)
keeps working. `styles.css` still bundles the regular `theme.css`, so a strict consumer composes
`theme.strict.css` + `prose.css` + the font imports itself. This is a utility-generation
boundary, not a security boundary: arbitrary values, static utilities and later namespace
declarations still bypass it. What each reset removes, and what still gets past
it, is in [`docs/agent-guardrails.md`](./docs/agent-guardrails.md).

`styles.css` = `theme.css` + `prose.css` + web-font imports + opinionated global
resets (zero border-radius everywhere, base typography). Import that, or compose
the pieces yourself — but not both.

**Peer requirements.** `tailwindcss` v4 for either stylesheet, and
`@tailwindcss/typography` if you import `prose.css`, which loads it as a
`@plugin`. Both are optional peers: a Tailwind plugin resolves from *your*
`node_modules` at your build time, so neither can be bundled.
Leave Tailwind out and components are drawn as bare browser elements; in development,
`ThemeProvider` logs an error that says so.

### 3. Semantic tokens

Address **roles**, not hues. Each rung of the ladder declares its own mapping of
these roles, so a component that hard-codes `cyan` cannot be rethemed without
editing the component. Every pair is contrast-audited on every level by
`pnpm check:contrast`, which gates CI.

| Role group | Tokens | Use for |
|---|---|---|
| `--ds-accent-*` | `primary`, `secondary`, `tertiary`, `quiet` | Visual hierarchy |
| `--ds-intent-*` | `info`, `success`, `warning`, `danger` | Communicated meaning |
| `--ds-surface-*` | `base`, `raised`, `sunken`, `overlay` | Background elevation |
| `--ds-text-*` | `primary`, `secondary`, `muted`, `inverse` | Text prominence |
| `--ds-border-*` | `strong`, `default`, `subtle` | Rule weight |
| `--ds-font-*` | `display`, `body`, `mono`, `pixel` | Typography roles |

```tsx
import { Badge, Tag, accentVar, semanticTokens } from '@rtkelly-labs/design-system';

<Badge accent="primary">HIERARCHY</Badge>
<Tag text="deprecated" accent="danger" />          {/* meaning, not colour */}
<div style={{ borderColor: accentVar('secondary') }} />
<div style={{ background: semanticTokens.surface.raised }} />
```

Tailwind aliases are generated too: `text-accent-primary`, `bg-surface-raised`,
`border-edge-subtle`, `text-intent-danger`.

The legacy palette names (`'cyan' | 'pink' | 'yellow' | 'green'`) still resolve to
identical values, so existing call sites keep working — but they are deprecated.

### 4. Check your own code

`ds-lint` finds type and colour written as a value, such as `text-sm`, `font-size: 13px` or `#fff`, and says what to
use instead. Run it in CI rather than copying the rules; it fails on any finding.

For colour it finds hex values, Tailwind's palette (`bg-red-500`) and `dark:` colours. It does not find `red`,
`rgb(255 0 0)` or other CSS colour functions, so a clean run does not mean there is no literal colour.

```bash
pnpm exec ds-lint src                  # both
pnpm exec ds-lint --only tokens src    # colour alone, or `type`
```

For a line that has to stay as it is, list it in a JSON file, which works for both kinds:

```bash
pnpm exec ds-lint --exceptions-file ds-exceptions.json src
```

```json
[{ "file": "src/chip.css", "match": "font-size: 11px", "reason": "Matches GitHub's label chips" }]
```

An entry covers every place in that file with the same text, including one added later. An entry with no reason fails, and so does one that no longer excuses anything. A type exception can also be a comment
on the line, `ds-allow-type: <reason>`, unless you pass `--no-inline-exceptions`.

---

## 📚 Documentation Portal

A complete chrome kit for MDX documentation sites.

```tsx
import {
  DocsLayout, DocsHeader, DocsSidebar, TableOfContents,
  Breadcrumbs, DocPager, Prose, CodeBlock, CodeTabs, CodeTab, AnchorHeading,
  DocsLinkProvider, mdxComponents,
} from '@rtkelly-labs/design-system';
import '@rtkelly-labs/design-system/prose.css';
```

**Every section is addressable.** Headings render through `AnchorHeading`, which gives
each one a `#slug` id and a hover affordance that copies the *absolute* URL including
the hash — the thing you actually paste into a ticket.

**The header is durable.** `DocsHeader` is sticky and measures its own height into
`--docs-header-height`. That single value feeds `scroll-padding-top`, the
`scroll-margin-top` on every heading, and the scroll-spy reading line — so anchors
never land underneath the bar, at any viewport width.

**Bring your own router.** Wrap the app in `DocsLinkProvider` and all chrome navigation
goes through it instead of hard-navigating:

```tsx
import { Link } from 'react-router-dom';

<DocsLinkProvider component={({ href, ...props }) => <Link to={href} {...props} />}>
  <App />
</DocsLinkProvider>
```

**Code tabs switch together.** `CodeTabs` is the language / package-manager
switcher: a real `tablist` with arrow-key traversal. Blocks sharing a `group`
switch as one and the choice persists across pages, so a reader picks `pnpm`
once. Fenced blocks inside a `CodeTab` attach to the strip automatically.

**One MDX mapping.** `mdxComponents` maps `h1`–`h6` → anchored headings, `pre` →
`CodeBlock`, `a` → router-aware links, and exposes `NoteBlock` / `TLDR` / `Card` /
`Tag` to MDX authors. Pass it to any MDX provider so every site renders Markdown
identically.

`prose.css` styles the bare tags a Markdown pipeline emits (`ul`, `ol`, `table`,
`blockquote`, `hr`, inline `code`, task lists), plus GitHub alert syntax
(`> [!NOTE]`) as produced by `remark-github-blockquote-alert`, and code titles from
`remark-code-title`. It is plain CSS on purpose: the docs chrome is layout-critical,
and Tailwind v4 skips `node_modules` in automatic content detection, so a
misconfigured `@source` would half-break a sidebar rather than fail loudly.

---

## 🛠 Repository & Publishing

- **Repository**: `https://github.com/rtkelly-labs/design-system`
- **npm**: `@rtkelly-labs/design-system` on `https://registry.npmjs.org`
- **CI Pipelines**:
  - `ci.yml`: Typecheck, package build, Storybook build, and the Linux visual, a11y and edge suites.
  - `publish-package.yml`: npm staging (stable on main, dev prereleases via dispatch); a maintainer approves each staged version.
  - `publish-dev-command.yml`: `/publish-dev` PR comment handler.
  - `evidence-archive.yml`: after each `main` run, publishes its stored evidence parts as assets of the weekly `evidence-<ISO week>` prerelease (never "Latest").
- **Evidence**: every run of `ci.yml`, `reports.yml` and `storybook-walkthrough.yml` uploads `evidence-<part>-<sha>` artifacts and a manifest naming them — 14 days on a pull request, deduplicated against the merge base; `main` keeps them for good as release assets. See [`docs/evidence-pipeline.md`](./docs/evidence-pipeline.md#evidence-per-commit).
