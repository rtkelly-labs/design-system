# @umbound/design-system

The design system for **ryankelly.dev** and every project beside it. **Chalk on slate, ink on paper**: two themes, `slate`
and `sketch`, each drawn on its own terms, with square corners, hard lines and very little emphasis.

- **See it**: [design-system.ryankelly.dev](https://design-system.ryankelly.dev) has every component, with its props.
- **How it should look**: [`DESIGN.md`](https://github.com/umbound/design-system/blob/main/DESIGN.md)
- **Why it is built this way**: [the decision records](https://github.com/umbound/design-system/tree/main/packages/design-system/docs/adr)

## Install

```bash
pnpm add @umbound/design-system tailwindcss @tailwindcss/typography
```

ES modules only, for React and Tailwind v4, on Node 22 or later. Components that need no browser render on the server.
Before 1.0 a minor version may break: the
[release notes](https://github.com/umbound/design-system/releases) say what to do.

## Set up

```tsx
import '@umbound/design-system/styles.css';
import { Button, Card, PageTitle, ThemeProvider } from '@umbound/design-system';

export function App() {
  return (
    <ThemeProvider defaultLevel="slate">
      <PageTitle>Releases</PageTitle>
      <Card>
        <Button variant="primary">Publish</Button>
      </Card>
    </ThemeProvider>
  );
}
```

`styles.css` has everything: tokens, prose, fonts and the base styles. To use only the tokens, import `theme.css` instead,
in your own stylesheet:

```css
@import "tailwindcss";
@import "@umbound/design-system/theme.css";
```

With `next build --webpack`, add the package to `experimental.optimizePackageImports`, or unused components stay in the
bundle.

To make Tailwind's own colours, fonts, corners and shadows do nothing, import `theme.strict.css` in place of `theme.css`,
with `prose.css` and the fonts you want, and not `styles.css`. Then `bg-slate-500` and `shadow-lg` draw nothing. So do
`bg-white` and `text-black`: use `bg-fixed-white` or `text-content-inverse`. It says nothing when it drops a class, and an
arbitrary value still gets past it, so keep the lint below.

Leave Tailwind out and components are drawn as bare browser elements. In development, `ThemeProvider` logs an error that
says so.

## Check your own code

`ds-lint` comes with the package, so there is nothing else to install. Put it in a script and run that in CI:

```json
{ "scripts": { "lint:design": "ds-lint src" } }
```

It fails on any finding, and says what to write instead and which part of
[`DESIGN.md`](https://github.com/umbound/design-system/blob/main/DESIGN.md) it enforces. `ds-lint --rules` prints every rule.
There are four kinds:

| | Finds |
|---|---|
| `type` | text with a written size or weight, such as `text-sm` or `font-size: 13px` |
| `tokens` | a written colour, such as `#fff` or `bg-red-500`. It does not find `red` or `rgb(255 0 0)` |
| `form` | what the design never has, such as a rounded corner, a blurred shadow or `<Badge>FAILED</Badge>` |
| `overrides` | a part given another look through its `data-slot`, or a `--ds-*` variable that is not yours to set |

You may place or size a part. You may set `--ds-role-*`, `--ds-font-*`, `--ds-weight-*`, `--ds-word-*`,
`--ds-focus-color` and `--ds-focus-offset`, and no other `--ds-*`. [ADR
0025](https://github.com/umbound/design-system/blob/main/packages/design-system/docs/adr/0025-what-a-consumer-may-change.md)
says where the line is. `--only type` checks one kind. `--roles-only` also refuses `font-mono`, `font-bold` and `text-body`,
so that every size, weight and font comes from a role.

**To start with code that has findings**, list them once, with the reason, and pass the list from then on:

```bash
pnpm exec ds-lint --exceptions-file ds-exceptions.json --adopt "Here before the check" src
pnpm exec ds-lint --exceptions-file ds-exceptions.json src
```

Each entry names a file, the text found and how many there are. One more fails, and so does an entry that excuses nothing,
so the list only shrinks. An entry you wrote without a `count` excuses any number, so add one. `--prune` takes out what you
have fixed. `--adopt` lists each rule once: when a new version brings a rule, run it again, and it lists what that rule finds
and nothing else.

## Use colours by their job

```tsx
import { Badge, accentVar } from '@umbound/design-system';

<Badge accent="danger">Failed</Badge>
<p className="bg-surface-raised text-intent-danger" />
<div style={{ borderColor: accentVar('secondary') }} />
```

A colour is asked for by what it does, never by what it looks like, so it is right on both themes. Outside the browser, use
the [Design Tokens](https://www.designtokens.org) files under `@umbound/design-system/tokens/` and the terminal
schemes under `@umbound/design-system/terminal/`.

## Documentation sites

`DocsLayout`, `DocsHeader`, `DocsSidebar`, `TableOfContents` and `DocPager` are the frame. Pass `mdxComponents` to your MDX
provider so that Markdown looks the same everywhere, and wrap the application in `DocsLinkProvider` so that links use your
router:

```tsx
<DocsLinkProvider component={({ href, ...props }) => <RouterLink to={href} {...props} />}>
  <App />
</DocsLinkProvider>
```

## Another language

The package says everything in English, and every word of it can be replaced. `en` is the whole catalogue and `Messages` is
its type. A message is a string, or a function from its values to a string. The values are one object, and each has a
name, so the words can come from whatever i18n library the application has, or from an object written by hand:

```tsx
'use client';
import { LocaleProvider, type MessagesOverride } from '@umbound/design-system';

const german: MessagesOverride = {
  modal: { close: 'Dialog schließen', dismiss: 'Schließen' },
  combobox: { remove: ({ label }) => `${label} entfernen` },
};

export function Language({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider locale="de" messages={german}>
      {children}
    </LocaleProvider>
  );
}
```

- `locale` is what numbers, dates and sorting follow. Left out, they are written as English, as the words are, so a
  server and a browser draw the same page.
- A component takes `labels` to replace its words for itself alone: `<Modal labels={{ close: 'Close settings' }} />`.
- A component drawn on the server reads no provider, so it takes `labels`, and `locale` where it writes a number or a
  date, each time.
- The provider goes in a `'use client'` file, because a message can be a function.

With an i18n library, hold its `t` to `MessageValues`, which says what each message is given. A name that is wrong, in the
message or in its values, does not typecheck:

```tsx
import type { MessageName, MessagesOverride, MessageValues } from '@umbound/design-system';
import i18next from 'i18next';

const t: <Name extends MessageName>(name: Name, values: MessageValues[Name]) => string =
  (name: string, values: object) => i18next.t(name, { ...values });

const translated: MessagesOverride = {
  combobox: { remove: (values) => t('combobox.remove', values) },
  runTree: { tokenCount: (values) => t('runTree.tokenCount', values) },
};
```

TypeScript cannot see two things. A file of JSON is only strings to it, so draw the components in a test with each
language. And it lets an object into a template string, where it says `[object Object]`: turn on `typescript-eslint`'s
`restrict-template-expressions`, and take the values apart in the parameter, as above.

Barlow draws Latin and Vietnamese, and JetBrains Mono adds Cyrillic and Greek. For another script, load a face for it and
name it after the package's own:

```css
:root {
  --ds-font-body-more: "Noto Sans Arabic";
  --ds-font-display-more: "Noto Sans Arabic";
  --ds-font-mono-more: "Noto Sans Arabic";
}
```

## Right to left

Layout, arrow keys and the arrows that point along a line follow the page's direction. Set it on `<html>`, and tell the
widgets, which cannot read it:

```tsx
<html dir="rtl">
  <body>
    <DirectionProvider direction="rtl">
      <App />
    </DirectionProvider>
  </body>
</html>
```

Charts, code, logs and diffs stay left to right.

The `rtl:` variant reads a `dir="rtl"` above it, and stops at a `dir="ltr"`. It does not see a direction the browser works
out, so text under `dir="auto"` runs its own way and an `rtl:` class in it does nothing. Where a class has to follow the
text, set `dir` to the direction.

A long word in a heading breaks where its line ends. To break it at a syllable, with a hyphen, set the page's `lang` and
turn hyphens on. The browser does the splitting, and leaves a language it has no word list for as it was:

```css
:root:lang(de) {
  --ds-heading-hyphens: auto;
}
```

## Screenshots, PDFs and video

To draw the same thing twice, use `<ThemeProvider defaultLevel="slate" scoped>`, wait for `document.fonts.ready`, and turn
off transitions and animations. `scoped` stops the theme following the reader's stored choice or their system.

## For agents

The package ships skills in `skills/`: how to use it, and how to judge the result. Every export, prop and token is in
`dist/index.d.ts`. If it is not there, it does not exist.

## Try an unreleased change

Comment `/publish-dev` on a pull request. After a maintainer approves the build, install it with
`pnpm add @umbound/design-system@dev`.

MIT. Some components are adapted from mdxcn, and the icons are Material Symbols: see the `LICENSE-*` files.
