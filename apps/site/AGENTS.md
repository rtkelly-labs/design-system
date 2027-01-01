# AGENTS.md: the applied site

A Next.js website built only from `@rtkelly-labs/design-system`: live demos, component documentation and full-page
examples. It is private, and it is served under `/site/` of the Storybook deployment
([`docs/operations.md`](../../packages/design-system/docs/operations.md)). It is also the repository's one real
server-rendering consumer, so a change that breaks one fails here. Whole product pages belong in
[`apps/samples`](../samples/AGENTS.md), and the five shown under `/examples/` are imported from there.

From the workspace root, `pnpm site` builds the package and starts the site, and `pnpm site:build` exports it. The scripts
in this folder expect the package to be built already.

## Rules that are not discoverable

1. **Import only from `@rtkelly-labs/design-system`**, and the product pages from `@rtkelly-labs/design-system-samples`,
   in `src/samples/index.tsx`. Never copy one of them into this folder. Put event handlers in client components, and pass data that can be
   serialised across the boundary.
2. **Examples are files, not strings.** The page mounts the file and prints the same file as its code.
3. **Nothing about the package is written by hand.** Props, the catalogue, the navigation and the principles are
   generated from the package, its stories, its `.preview.ts` files and `DESIGN.md` §1. When a table is wrong, fix the package.
4. **One registry**, `src/content/registry.ts`, builds the index, the pager, the contents and the search.
5. **Fake data is seeded.** No `Math.random`, `Date.now` or `toLocaleString` in a render: each breaks hydration.
6. **Never add `serve` to a `package.json` in the workspace.** Once it is in the lockfile, the `npx serve` that the
   package's browser tests use finds no binary.
7. **When the package cannot express something, open an issue on it first.** Then add the smallest workaround, with a
   comment naming the issue.
8. **Everything is under the `/site` basePath, and Storybook is not.** `next/link` adds the prefix, so write `/docs/...`. A
   plain `<a>` to a page here gives a 404. Link to Storybook with `storybookUrl()`.
9. **Examples are compositions the package exports.** Importing a story's fixture compiles a second copy of the library
   into the site.

## Adding a page

- **A component**: examples in `src/examples/<slug>/`, a definition in `src/content/components/<slug>.ts`, and an entry in
  the registry. Copy the nearest one.
- **A post**: `src/app/docs/<group>/<slug>/page.mdx` and an entry in `src/content/posts.ts`. Headings are plain text. Run
  `pnpm generate` after changing one. Link issues by URL, because `#123` reads as a colour. Take colours and figures from
  the package's exports.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
