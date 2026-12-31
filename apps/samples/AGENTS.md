# AGENTS.md: the samples

Whole product pages built on `@rtkelly-labs/design-system`, a harness that shows two variants of one side by side without
saying which is which, and a compendium that prints them all. Why they are set up this way is
[ADR 0013](../../packages/design-system/docs/adr/0013-samples-live-in-the-monorepo.md). The repository's conventions are in
[`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md); its rules for components do not bind a sample.

```bash
pnpm ds                            # pack the package from this checkout and install it; run again after changing it
pnpm ds npm:<version>              # or a published version, git:<ref> or path:<checkout>
pnpm dev
pnpm judge experiments/<id>.json   # a blind session
pnpm report experiments/<id>.json  # what it found
pnpm build && pnpm sandbox:sweep   # look for combinations of components that do not fit
pnpm storybook                     # the samples as stories; the package's Storybook shows them too
pnpm compendium                    # print every sample; `node harness/cli.ts` lists its options
```

## Rules that are not discoverable

1. **The package arrives as a tarball, never a link.** Do not change it to `link:` or `workspace:`, and do not add this
   folder to the workspace.
2. **The lockfile's design-system entry moves** with every package change. Commit the lockfile only when the samples' own
   dependencies change.
3. **Samples are deterministic.** Fake data comes from `src/data/fixtures.ts`. No `Math.random`, `Date.now` or
   `toLocaleString` in a render: in a blind trial, a difference that is not the design spoils the answer.
4. **A sample is registered three times**: its facts in `src/samples/registry.ts`, its renderer in `src/samples/index.tsx`
   and its story in `src/stories/`. `pnpm check:stories` says what is missing.
   Its `group` is what someone goes there to do. Past about six in a group, make a section rather than a longer list.
5. **Colour by role, with no exceptions** but the colours an open proposal is comparing, in
   `src/proposals/candidates.ts`.
6. **`?level=`, `?weight=` and `?embed=1` must keep working.** The harness sets a pane through them, because panes are on
   different origins and share no storage.
7. **Verdicts and printed output stay local.** Verdicts hold free-text reasons, and the repository is public.
8. **Ports 8130 to 8139 are this app's.** Start nothing on a framework's default port.
9. **Build caches live outside the checkout**, in `~/.cache/design-system-samples`. Inside it, a build would find this
   checkout's `node_modules`. It is safe to delete.
10. **Playwright is the root's version**, so bump the two together.
11. **Styling is Tailwind only**, in the harness too. `harness/no-css.test.ts` names the exceptions.
12. **Posts use the package's MDX map unchanged**, because what a post looks like here is what a consumer gets. A misspelt
    prop in `.mdx` is not a type error, so look at the page.

**A window of the desktop is an iframe, and the two talk by messages alone**, so an app can be a page of any site.
`src/samples/bridge.ts` is the whole of it. It imports nothing, so it can be copied, and each side drops a message from
any other page or origin.

**A row that goes on past the edge of a phone uses `src/apps/scroll-cue.tsx`**: a pager where one pane fits at 390px, arrows
on the edge where several items do. The header there is the rule. Do not make a third shape.

**A front page's title is set by `src/apps/front/Title.tsx`**, as large as its box allows. Try a layout with one short word,
one long word, three words and an accent. The drawing of `peaks` is chosen by the marks in `src/apps/peaks/appeal.ts`.
Change a mark only after looking at pictures from many seeds: a high mark on a poor picture is a fault in the mark.

**A proposal lives only while its comparison is open.** Once decided, delete it and every alternative, and put the
question, the choices, the answer and the evidence in the commit message.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
