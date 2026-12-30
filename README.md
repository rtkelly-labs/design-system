# design-system

The design system for ryankelly.dev and the projects beside it.

| | |
|---|---|
| [`packages/design-system`](./packages/design-system) | the components, the two themes and the tokens |
| [`packages/design-system-report`](./packages/design-system-report) | turns a `.tsx` file into one HTML report |
| [`apps/site`](./apps/site) | the documentation site, built only from the package |
| [`apps/samples`](./apps/samples) | whole product pages, which install the package as a consumer would |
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
pnpm samples:install   # then `pnpm samples`: the product pages, which have their own lockfile
pnpm build
pnpm -r test
```

`packageManager` in `package.json` names the pnpm version, and CI reads it from there. pnpm 10 and later switch to it by
themselves. pnpm 9 ignores it, and the settings in `pnpm-workspace.yaml` with it, so upgrade that first.
