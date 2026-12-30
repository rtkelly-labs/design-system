# AGENTS.md — @rtkelly-labs/design-system-site

The applied design-system website: a Next.js App Router site built only from
`@rtkelly-labs/design-system`. It has a homepage of live demos, component docs and
full-page examples. It is private and not published. It **is** deployed, but not by a
project of its own: the Storybook Vercel project serves it under `/site/`, beside
Storybook at `/` ([`docs/hosting.md`](../../packages/design-system/docs/hosting.md),
"The applied site, embedded").

It is also the repo's one real Next.js consumer. It is where Server Components,
client boundaries, SSR and hydration are tested against the package's built
`dist/`, so a change that passes every package gate but breaks a consumer fails the
`site` job in `ci.yml`.

Its examples are single components and full pages written for the docs. Whole product
pages (a Kanban board, an inbox, settings, a calendar, an editor workbench) live beside it in
[`apps/samples`](../samples/AGENTS.md), which installs the package as a packed tarball and
prints them as the samples compendium. A docs page that needs an application-scale example
should point there rather than grow a second copy.

Package manager is **pnpm** (`node >=22`). See the [root README](../../README.md)
for the workspace, and [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)
for the rules the site follows as a consumer: Base UI is the only interaction
library, and colour is addressed by role, never by hue.

## Commands

From the workspace root, `pnpm site` (dev) and `pnpm site:build` build the package
first. Inside `apps/site` the scripts below assume `packages/design-system/dist`
already exists (`pnpm --filter @rtkelly-labs/design-system build`), so that CI, which
builds the package once in its own step, does not build it twice. The site resolves it through its exports
map, as an npm consumer would.

| | |
|---|---|
| `pnpm dev` | generate docs data, then `next dev` at http://localhost:8101/site |
| `pnpm build` | generate docs data, then the static export to `out/` |
| `pnpm start` | serve `out/` at http://localhost:8102/site the way Vercel serves it (`scripts/serve-deploy.mjs`) |
| `pnpm generate` | rewrite `src/generated/` from the package (gitignored): the docs data, and the pictures beside the index |
| `pnpm lint` | typescript-eslint, `react-hooks` and `jsx-a11y`, with zero warnings allowed |
| `pnpm check:tokens` | the package's published `scanTokenRules` over `src/`, budget 0 |
| `pnpm typecheck` | generate, then `tsc --noEmit` |

## Rules that are not discoverable

1. **Import directly from `@rtkelly-labs/design-system`.** The package's per-module
   build marks interactive components as client references. Server-safe components and
   helpers remain on the server. Put event handlers in client components and pass
   serialisable props across their boundaries. The site build verifies this against `dist/`.
2. **Examples are files, not strings.** A page example is a component under
   `src/examples/<page>/<name>.tsx`, registered in `src/examples/index.ts`. The
   preview mounts it and the code block prints the same file, highlighted at
   build time. Never paste a snippet into page metadata.
3. **Nothing about the package is hand-written.** Props tables, the catalogue
   (what it says and draws is each component's `.preview.ts`, in the package),
   the component categories and the nav vocabulary come from
   `scripts/generate-docs-data.mts`. It runs react-docgen-typescript with
   Storybook's options and reads story titles plus `.storybook/sidebar.ts`. When a
   The overview's principles are `DESIGN.md` §1, parsed by the same script. When a
   table looks wrong, fix the package's JSDoc or types, not the site. The
   `SHIMS` table there is the one exception, and each entry names its issue.
   The picture of a component beside the index is its stories, drawn by
   `scripts/generate-pictures.mjs`, which fails when a listed component has none.
   Which stories, and how wide, is
   `packages/design-system-report/reports/pictures.tsx`: the compendium's, unless it
   says otherwise. The small drawings on the components page are the package's
   `*.preview.ts` files, and are not these.
4. **One registry.** `src/content/registry.ts` builds the index, pager order,
   contents rail and search index from the page definitions in
   `src/content/`. Headings are rendered from the same definitions, so an id
   cannot drift from its anchor.
5. **Fake data is seeded.** `src/data/fixtures.ts` uses a fixed seed and a
   fixed epoch, and formats dates by hand in UTC. No `Math.random`,
   `Date.now` or `toLocaleString` anywhere a render can reach, because each is a
   hydration mismatch and an unstable screenshot.
6. **Do not add `serve` to any workspace `package.json`.** The package's
   Playwright configs start `npx serve`, and once `serve` is in the lockfile
   `npx` stops fetching it and finds no binary in `packages/design-system`, so
   `test:a11y` fails with `serve: command not found`.
7. **When the package can't express something, record it before working
   around it.** Open an issue on `rtkelly-labs/design-system` with a repro, then
   put the smallest site-local workaround in place with a comment naming the
   issue. The current ones are 306, 309, 310, 311 and 312.

8. **Everything is under the `/site` basePath, and Storybook is not.** `next/link`,
   `router.push` and the package's links (through `RouterLink`) add the prefix, so
   write internal hrefs as `/docs/...`, never `/site/docs/...`. A plain `<a>` to an
   internal page does not get it and 404s. Storybook links are the reverse: build them
   with `storybookUrl()` from `src/lib/links.ts`, which returns a root-relative
   `/?path=...` that `RouterLink` leaves alone, so one build links correctly on every
   domain. Under `next dev` they point at production, because nothing serves `/`.
9. **Examples are compositions the package exports.** A sample page under
   `/examples/<slug>/` is registered in `src/content/samples.ts` and rendered by
   `src/samples/index.tsx`. Story fixtures in `packages/design-system/src/stories/`
   import components from source by relative path, so importing one here would
   compile a second copy of the library into the site. Move a fixture to where both
   can import it first; do not copy it.
10. **Posts are `.mdx` under `src/app/docs/<group>/<slug>/page.mdx`, registered in `src/content/posts.ts`.**
    Sections come from the file's `##`/`###` headings at generate time, slugged with the package's
    `slugify`, so an anchor cannot drift from the contents rail. Colours and figures come from the
    package's exports, never literals; `check:tokens` scans `.mdx`. The steps are under "Adding a post".

## Adding a component page

1. Write the examples under `src/examples/<slug>/` and add them to `src/examples/index.ts`.
2. Add `src/content/components/<slug>.ts` (a `ComponentPageDef`: lede,
   examples, the components whose props to show, accessibility notes and keys).
3. Add it to `COMPONENT_PAGES` in `src/content/registry.ts`. The nav, pager,
   TOC, search and static params follow from that.

## Adding a post

1. Create `src/app/docs/<group>/<slug>/page.mdx`.
2. Register it in `src/content/posts.ts` (file, href, title, group, lede, keywords).
3. Wrap the body in `<Post href="/docs/<group>/<slug>">` and export
   `metadata = postMetadata('/docs/<group>/<slug>')`, both from `@/components/docs/Post`.
4. `src/generated/` is gitignored and `pnpm dev` generates once, so re-run `pnpm generate`
   after you edit a heading.
5. A package figure the post uses must also be added to `src/mdx-components.tsx`, which lists
   components one by one.
6. Headings are plain text. The generator throws on `{ < & _` or a backslash in one.
7. Link issues by URL. `#NNN` trips the hex rule in `check:tokens`.
8. Colours and numbers come from package exports (`LEVELS`, `PALETTE_HUES`, `contrastRatio`,
   `auditContrast`), never literals.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
