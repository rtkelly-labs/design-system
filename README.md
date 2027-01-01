# design-system

The design system for ryankelly.dev and the projects beside it.

| | |
|---|---|
| [`packages/design-system`](./packages/design-system) | the components, the two themes and the tokens |
| [`packages/design-system-report`](./packages/design-system-report) | turns a `.tsx` file into one HTML report |
| [`packages/design-system-slides`](./packages/design-system-slides) | presentations: a slide, and the deck that pages through them |
| [`packages/design-system-site-kit`](./packages/design-system-site-kit) | a personal or marketing website and its blog: the sections of a landing page, a post, and the pages for when something is wrong |
| [`packages/packaging`](./packages/packaging) | how every published package is built, packed and staged. Not published |
| [`apps/site`](./apps/site) | the documentation site, built only from the packages |
| [`apps/samples`](./apps/samples) | whole product pages built on the packages. The site shows some of them |
| [`reference`](./reference) | other people's work, for looking at only. Nothing here is shipped |

## The documents

- [`DESIGN.md`](./DESIGN.md): how everything should look, and why.
- [Decision records](./packages/design-system/docs/adr): how it is built, and why.
- [`packages/design-system/AGENTS.md`](./packages/design-system/AGENTS.md): how to work on it.

They hold decisions. What the code can answer is left to the code.

## Start

```sh
pnpm install
pnpm storybook         # the components
pnpm site              # the documentation site
pnpm samples           # the product pages
pnpm build             # every published package
pnpm check:pack        # each of them, as a consumer gets it
pnpm -r test
```

Every folder in `packages/` that is not private is published. They have one version (`pnpm version:set <x.y.z>`), one
build and one release ([ADR 0022](./packages/design-system/docs/adr/0022-what-the-package-ships.md)).

`packageManager` in `package.json` names the pnpm version, and CI reads it from there. pnpm 10 and later switch to it by
themselves. pnpm 9 ignores it, and the settings in `pnpm-workspace.yaml` with it, so upgrade that first.

To move to another pnpm, change `packageManager`, run `pnpm install`, and commit `pnpm-lock.yaml` with it: the lockfile pins
pnpm too, and a frozen install fails when the two differ.
