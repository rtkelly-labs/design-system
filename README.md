# design-system — workspace

The published packages live under [`packages/`](./packages), and private applications that
consume them under [`apps/`](./apps). This root holds only what
belongs to the repository rather than to any one package: the workflows, the single
`pnpm-lock.yaml` a workspace install writes, `vercel.json`, and the unlicensed
[`reference/`](./reference) material that no package ships.

| Package | |
|---|---|
| [`@rtkelly-labs/design-system`](./packages/design-system) | The design system itself — components, the two-level theme ladder, the tokens, and the gates that hold them. Start at its [`AGENTS.md`](./packages/design-system/AGENTS.md). |
| [`@rtkelly-labs/design-system-report`](./packages/design-system-report) | The report generator — renders a TSX file to one self-contained HTML report, styled by the design system. See its [`AGENTS.md`](./packages/design-system-report/AGENTS.md). |

| App | |
|---|---|
| [`@rtkelly-labs/design-system-site`](./apps/site) | Private. The applied site: a Next.js App Router website built only from the package — a live homepage, the component documentation and full-page examples. Served under `/site/` of the Storybook deployment. See its [`AGENTS.md`](./apps/site/AGENTS.md). |

The report generator is a separate package because it depends on the design system and the design
system does not depend on it. Installing the components does not bring in the report tooling.

## Working in here

```sh
pnpm install                 # one install, both packages
pnpm build                   # build every package, in dependency order
pnpm -r test                 # every package's unit suite
pnpm storybook               # the design system's Storybook
pnpm site                    # build the package, then the applied site on :8101/site
pnpm build:deploy            # what Vercel builds: Storybook at /, the site at /site/, in deploy-output/
pnpm serve:deploy            # serve deploy-output/ as Vercel does (cleanUrls, trailing slash, headers) on :8104
```

Anything narrower is a package concern: `cd packages/design-system` and use the scripts
documented in its `AGENTS.md`. CI does the same — every job sets
`working-directory: packages/design-system`, so each step reads as it did when the
package was the repository.
