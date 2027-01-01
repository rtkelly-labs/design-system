import { describe, expect, it } from 'vitest';

import { requiredPeers, siblingsOf, tarballProblems } from './check-pack.mjs';

const manifest = (more = {}) => ({
  name: '@scope/kit',
  version: '1.2.3',
  types: './dist/index.d.ts',
  exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' }, './styles.css': './dist/styles.css' },
  bin: { kit: './dist/cli.js' },
  files: ['dist', 'README.md', 'skills', '!skills/_artifacts'],
  ...more,
});
const FILES = ['package.json', 'README.md', 'dist/index.js', 'dist/index.d.ts', 'dist/styles.css', 'dist/cli.js', 'skills/use/SKILL.md'];

describe('tarballProblems', () => {
  it('passes a tarball that is what the manifest says', () => {
    expect(tarballProblems(manifest(), FILES)).toEqual([]);
  });

  it.each([
    ['an export', 'dist/styles.css', /`exports` names dist\/styles\.css/],
    ['the types', 'dist/index.d.ts', /`types` names dist\/index\.d\.ts/],
    ['a command', 'dist/cli.js', /`bin` names dist\/cli\.js/],
    ['a whole `files` entry', 'README.md', /`files` names README\.md, and the tarball has nothing there/],
  ])('finds %s the manifest promises and the tarball lacks', (_, lost, message) => {
    expect(tarballProblems(manifest(), FILES.filter((file) => file !== lost)).some((one) => message.test(one))).toBe(true);
  });

  it('refuses a file `files` does not name, and one it excludes', () => {
    expect(tarballProblems(manifest(), [...FILES, 'src/index.ts'])).toEqual(['src/index.ts is in the tarball, and `files` does not name it']);
    expect(tarballProblems(manifest(), [...FILES, 'skills/_artifacts/notes.txt'])).toHaveLength(1);
  });

  it('refuses a `workspace:` range, which only this repository can resolve', () => {
    const problems = tarballProblems(manifest({ peerDependencies: { '@scope/core': 'workspace:^' } }), FILES);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('@scope/core');
  });
});

describe('requiredPeers', () => {
  it('leaves out the peers marked optional', () => {
    expect(
      requiredPeers({ peerDependencies: { react: '^19', playwright: '^1', tailwindcss: '^4' }, peerDependenciesMeta: { playwright: { optional: true } } }),
    ).toEqual({ react: '^19', tailwindcss: '^4' });
  });
});

describe('siblingsOf', () => {
  const pkg = (name, manifest = {}) => ({ name, manifest: { name, ...manifest } });
  const core = pkg('core');
  const kit = pkg('kit', { peerDependencies: { core: '^1' } });
  const slides = pkg('slides', { dependencies: { kit: '^1' }, devDependencies: { report: '^1' } });
  const report = pkg('report');

  it('is what a consumer installs with it: its dependencies here, and theirs', () => {
    expect(siblingsOf(slides, [core, kit, slides, report]).map((one) => one.name)).toEqual(['kit', 'core']);
    expect(siblingsOf(core, [core, kit, slides, report])).toEqual([]);
  });
});
