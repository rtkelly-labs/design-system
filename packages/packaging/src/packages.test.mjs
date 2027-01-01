import { describe, expect, it } from 'vitest';

import { checkManifests, inDependencyOrder, manifestProblems, PACKAGING_NAME, publishablePackages, sharedVersion } from './packages.mjs';

const CONFIG = `import { definePackage } from '${PACKAGING_NAME}';\nexport default definePackage({});\n`;

/** A manifest that breaks no rule, to break one rule at a time. */
const good = (name, directory, more = {}) => ({
  name,
  dir: `/repo/${directory}`,
  directory,
  manifest: {
    name,
    version: '1.2.3',
    type: 'module',
    types: './dist/index.d.ts',
    exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' }, './styles.css': './dist/styles.css' },
    files: ['dist'],
    scripts: { build: 'tsup', 'check:pack': 'node ../packaging/src/check-pack.mjs' },
    publishConfig: { access: 'public' },
    repository: { type: 'git', url: 'https://example.test/repo.git', directory },
    ...more,
  },
});
const core = () => good('@scope/core', 'packages/core');
const kit = (more) => good('@scope/kit', 'packages/kit', { peerDependencies: { '@scope/core': 'workspace:^' }, ...more });
const problemsOf = (packages, config = () => CONFIG) => manifestProblems(packages, config);

describe('publishablePackages', () => {
  it('is every package that is not private, with a package after what it depends on', () => {
    const packages = [
      { name: 'b-kit', manifest: { name: 'b-kit', dependencies: { 'c-core': 'workspace:^' } } },
      { name: 'a-tooling', manifest: { name: 'a-tooling', private: true } },
      { name: 'c-core', manifest: { name: 'c-core' } },
      { name: 'a-slides', manifest: { name: 'a-slides', devDependencies: { 'b-kit': 'workspace:*' } } },
    ];
    expect(publishablePackages(packages).map((one) => one.name)).toEqual(['c-core', 'b-kit', 'a-slides']);
  });

  it('orders by name where no dependency decides, so the order does not change between runs', () => {
    const names = ['zeta', 'alpha', 'mid'].map((name) => ({ name, manifest: { name } }));
    expect(inDependencyOrder(names).map((one) => one.name)).toEqual(['alpha', 'mid', 'zeta']);
  });

  it('refuses packages that depend on each other in a circle', () => {
    const packages = [
      { name: 'a', manifest: { name: 'a', dependencies: { b: 'workspace:^' } } },
      { name: 'b', manifest: { name: 'b', peerDependencies: { a: 'workspace:^' } } },
    ];
    expect(() => inDependencyOrder(packages)).toThrow(/circle: a, b/);
  });
});

describe('sharedVersion', () => {
  it('is the version when they agree', () => {
    expect(sharedVersion([core(), kit()])).toEqual({ version: '1.2.3' });
  });

  it('names each package and its version when they do not, and the command that fixes it', () => {
    const { problem } = sharedVersion([core(), kit({ version: '1.2.4' })]);
    expect(problem).toContain('@scope/core 1.2.3, @scope/kit 1.2.4');
    expect(problem).toContain('pnpm version:set');
  });
});

describe('manifestProblems', () => {
  it('passes packages that keep every rule', () => {
    expect(problemsOf([core(), kit()])).toEqual([]);
  });

  it.each([
    ['a version of its own', { version: '9.9.9' }, /released together at one version/],
    ['a build that is not tsup', { scripts: { build: 'rollup -c', 'check:pack': 'node ../packaging/src/check-pack.mjs' } }, /`build` does not run `tsup`/],
    ['no packed check', { scripts: { build: 'tsup' } }, /no `check:pack` script/],
    ['CommonJS as its type', { type: 'commonjs' }, /`type` is not `module`/],
    ['a `main`', { main: './dist/index.cjs' }, /has a `main` field/],
    ['no publishConfig', { publishConfig: undefined }, /publishConfig\.access/],
    ['a repository with no directory', { repository: { url: 'https://example.test/repo.git' } }, /`repository\.directory` is not `packages\/kit`/],
    ['a repository with no url', { repository: { directory: 'packages/kit' } }, /no `repository\.url`/],
    ['`files` without dist', { files: ['README.md'] }, /`files` does not name `dist`/],
    ['an entry with no types', { exports: { '.': './dist/index.js' } }, /needs a `types` and a `default`/],
    ['a second entry with no types', { exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' }, './charts': { default: './dist/charts.js' } } }, /exports\["\.\/charts"\]/],
    ['a `require` condition', { exports: { '.': { types: './dist/index.d.ts', require: './dist/index.cjs', default: './dist/index.js' } } }, /no CommonJS build/],
    ['no root entry', { exports: { './charts': { types: './dist/charts.d.ts', default: './dist/charts.js' } } }, /no `\.` entry/],
    ['no top-level types', { types: undefined }, /no top-level `types`/],
    ['a sibling by a written range', { peerDependencies: { '@scope/core': '^1.2.3' } }, /it is a `workspace:` range/],
  ])('refuses %s', (_, change, message) => {
    const problems = problemsOf([core(), kit(change)]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
    if (!('version' in change)) expect(problems[0]).toMatch(/^@scope\/kit: /);
  });

  it('refuses a package built some other way', () => {
    expect(problemsOf([core()], () => null)[0]).toMatch(/no `tsup\.config\.ts`/);
    expect(problemsOf([core()], () => "import { defineConfig } from 'tsup';\nexport default defineConfig({ format: ['cjs'] });")[0]).toMatch(
      /does not build with `definePackage`/,
    );
  });

  it('holds a package that writes the stylesheet for its components to exporting it', () => {
    const of = (pkg) => problemsOf([core(), pkg], () => CONFIG.replace('definePackage({})', 'definePackage({ utilities: true })'));
    expect(of(kit())).toEqual([]);
    expect(of(kit({ sideEffects: ['**/*.css'] }))).toEqual([]);
    expect(of(kit({ exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } } }))[0]).toMatch(/is not `\.\/dist\/styles\.css`/);
    expect(of(kit({ sideEffects: false }))[0]).toMatch(/`sideEffects` does not name/);
  });

  it('lets a stylesheet or a data file be a bare string in `exports`', () => {
    expect(problemsOf([good('@scope/core', 'packages/core', { exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' }, './tokens.json': './tokens.json' } })])).toEqual([]);
  });
});

describe('this repository', () => {
  it('has published packages that keep every rule', () => {
    const { packages, problems } = checkManifests();
    expect(problems).toEqual([]);
    expect(packages.length).toBeGreaterThan(0);
    expect(packages.every((one) => one.manifest.private !== true)).toBe(true);
  });
});
