import { describe, expect, it } from 'vitest';

import { devVersion, manifestToPack, packedProblems, readStageResult, releaseOf, stageAll, summarise, tagDecision } from './publish.mjs';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const OTHER = 'fedcba9876543210fedcba9876543210fedcba98';

const core = { name: '@scope/core', manifest: { name: '@scope/core', version: '1.2.3' } };
const kit = { name: '@scope/kit', manifest: { name: '@scope/kit', version: '1.2.3', peerDependencies: { '@scope/core': 'workspace:^' }, devDependencies: { '@scope/core': 'workspace:*' } } };
const slides = { name: '@scope/slides', manifest: { name: '@scope/slides', version: '1.2.3', dependencies: { '@scope/kit': 'workspace:^' } } };
const lone = { name: '@scope/lone', manifest: { name: '@scope/lone', version: '1.2.3' } };
const PACKAGES = [core, kit, lone, slides];
const NAMES = PACKAGES.map((one) => one.name);

/**
 * What pnpm writes for a `workspace:` range when it packs: the version in the other package's folder.
 * `siblingVersion` is that version, which is the release's only while every manifest carries it.
 */
const asPnpmPacks = (manifest, siblingVersion = manifest.version) => {
  const next = structuredClone(manifest);
  for (const field of ['dependencies', 'peerDependencies', 'devDependencies']) {
    for (const [name, range] of Object.entries(next[field] ?? {})) {
      if (range === 'workspace:^') next[field][name] = `^${siblingVersion}`;
      if (range === 'workspace:*') next[field][name] = siblingVersion;
    }
  }
  return next;
};

/**
 * A registry, and the three things the staging does to the world.
 * `registry` is name -> 'public' | 'staged' | 'refuses' | 'unseen' (public, and the question before staging gets no answer).
 */
function world(registry = {}, version = '1.2.3') {
  const calls = [];
  return {
    calls,
    effects: {
      isPublic: (name) => registry[name] === 'public',
      pack(pkg) {
        const manifest = asPnpmPacks(manifestToPack(pkg.manifest, { version, gitHead: SHA, names: NAMES }));
        return { tarball: `/tmp/${pkg.name.replace('@', '').replace('/', '-')}-${manifest.version}.tgz`, files: ['package.json', 'dist/index.js'], manifest };
      },
      stage(pkg, tarball, tag) {
        calls.push({ name: pkg.name, tarball, tag });
        switch (registry[pkg.name]) {
          case 'staged':
            return { status: 1, log: 'npm error code E409\nnpm error 409 Conflict - this version is already staged' };
          case 'unseen':
            return { status: 1, log: 'npm error You cannot publish over the previously published versions: 1.2.3.' };
          case 'refuses':
            return { status: 1, log: 'npm error code E403\nnpm error 403 Forbidden - no trusted publisher is configured for this package' };
          default:
            return { status: 0, log: `npm notice Staging to https://registry.npmjs.org/ with tag ${tag}\n+ ${pkg.name}@1.2.3 (staged with id stg_${pkg.name.split('/')[1]})` };
        }
      },
    },
  };
}
const run = (registry, more = {}) => {
  const { effects, calls } = world(registry, more.version);
  const outcomes = stageAll({ packages: PACKAGES, version: '1.2.3', tag: 'latest', gitHead: SHA, effects, ...more });
  return { outcomes, calls, states: Object.fromEntries(outcomes.map((one) => [one.name.split('/')[1], one.state])) };
};

describe('devVersion', () => {
  it('names the pull request and the commit', () => {
    expect(devVersion('1.2.3', '812', SHA)).toBe('1.2.3-dev.812.0123456');
  });

  it('is built on the stable version, also from a manifest that already carries a prerelease', () => {
    expect(devVersion('1.2.3-dev.1.aaaaaaa', 9, SHA)).toBe('1.2.3-dev.9.0123456');
  });

  it('uses 0 where there is no pull request', () => {
    expect(devVersion('1.2.3', '', SHA)).toBe('1.2.3-dev.0.0123456');
    expect(devVersion('1.2.3', undefined, SHA)).toBe('1.2.3-dev.0.0123456');
  });

  it('refuses what is not a pull request number or a commit, which arrive from outside', () => {
    expect(() => devVersion('1.2.3', '12; rm -rf /', SHA)).toThrow(/not a pull request number/);
    expect(() => devVersion('1.2.3', '12', '')).toThrow(/not a commit/);
    expect(() => devVersion('next', '12', SHA)).toThrow(/not a version/);
  });
});

describe('releaseOf', () => {
  it('stages a stable version under latest, and a dev build under dev', () => {
    expect(releaseOf('1.2.3')).toEqual({ version: '1.2.3', tag: 'latest' });
    expect(releaseOf('1.2.3', { dev: true, pr: '7', sha: SHA })).toEqual({ version: '1.2.3-dev.7.0123456', tag: 'dev' });
  });

  it('refuses to put a prerelease under latest', () => {
    expect(() => releaseOf('1.2.3-rc.1')).toThrow(/not a stable version/);
  });
});

describe('manifestToPack', () => {
  it('records the commit, and leaves a stable release its ranges', () => {
    const packed = asPnpmPacks(manifestToPack(kit.manifest, { version: '1.2.3', gitHead: SHA, names: NAMES }));
    expect(packed.gitHead).toBe(SHA);
    expect(packed.peerDependencies['@scope/core']).toBe('^1.2.3');
    expect(packedProblems(packed, { name: kit.name, version: '1.2.3', gitHead: SHA, names: NAMES })).toEqual([]);
  });

  it('pins a dev build to the other packages at exactly its own version', () => {
    const version = '1.2.3-dev.7.0123456';
    const packed = asPnpmPacks(manifestToPack(kit.manifest, { version, gitHead: SHA, names: NAMES }));
    expect(packed.version).toBe(version);
    expect(packed.peerDependencies['@scope/core']).toBe(version);
    expect(packed.devDependencies['@scope/core']).toBe(version);
    expect(packedProblems(packed, { name: kit.name, version, gitHead: SHA, names: NAMES })).toEqual([]);
  });

  it('does not change the manifest it was given', () => {
    const before = structuredClone(kit.manifest);
    manifestToPack(kit.manifest, { version: '1.2.3-dev.7.0123456', gitHead: SHA, names: NAMES });
    expect(kit.manifest).toEqual(before);
  });
});

describe('packedProblems', () => {
  const release = { name: kit.name, version: '1.2.3', gitHead: SHA, names: NAMES };
  const packed = (more) => ({ name: kit.name, version: '1.2.3', gitHead: SHA, peerDependencies: { '@scope/core': '^1.2.3' }, ...more });

  it.each([
    ['another version', { version: '1.2.2' }, /version 1\.2\.2, not 1\.2\.3/],
    ['another package', { name: '@scope/core' }, /is @scope\/core, not @scope\/kit/],
    ['no commit', { gitHead: undefined }, /records commit undefined/],
    ['a `workspace:` range, which is what npm would have published from the folder', { peerDependencies: { '@scope/core': 'workspace:^' } }, /still asks for @scope\/core as `workspace:\^`/],
    ['a sibling at another version', { peerDependencies: { '@scope/core': '^1.1.0' } }, /as `\^1\.1\.0`, not \^1\.2\.3/],
    ['a private package', { private: true }, /marked private/],
  ])('refuses a tarball with %s', (_, change, message) => {
    expect(packedProblems(packed(change), release).some((one) => message.test(one))).toBe(true);
  });

  it('refuses a dev build that would accept another dev build of a sibling', () => {
    const version = '1.2.3-dev.7.0123456';
    const problems = packedProblems(packed({ version, peerDependencies: { '@scope/core': `^${version}` } }), { ...release, version });
    expect(problems).toHaveLength(1);
  });
});

describe('readStageResult', () => {
  it('reads the stage id npm prints', () => {
    expect(readStageResult(0, '+ @scope/core@1.2.3 (staged with id stg_abc)')).toEqual({ state: 'staged', stageId: 'stg_abc' });
  });

  it('is staged without an id when npm gives none', () => {
    expect(readStageResult(0, '+ @scope/core@1.2.3 (staged)')).toEqual({ state: 'staged', stageId: undefined });
  });

  it('is not staged when npm exits 0 and never says it staged anything', () => {
    expect(readStageResult(0, 'npm notice (dry-run)')).toEqual({ state: 'failed' });
  });

  it('tells a version waiting for approval from one that is public and from a real refusal', () => {
    expect(readStageResult(1, 'npm error code E409').state).toBe('waiting');
    expect(readStageResult(1, 'npm error You cannot publish over the previously published versions: 1.2.3.').state).toBe('public');
    expect(readStageResult(1, 'npm error code E403').state).toBe('failed');
    expect(readStageResult(1, 'npm error code ENEEDAUTH').state).toBe('failed');
  });
});

describe('stageAll', () => {
  it('with nothing on the registry, stages every package, core first, each from its tarball', () => {
    const { calls, outcomes, states } = run({});
    expect(states).toEqual({ core: 'staged', kit: 'staged', lone: 'staged', slides: 'staged' });
    expect(calls.map((call) => call.name)).toEqual(NAMES);
    expect(calls.every((call) => call.tarball.endsWith('-1.2.3.tgz') && call.tag === 'latest')).toBe(true);
    expect(outcomes[0].stageId).toBe('stg_core');
  });

  it('with some public and some waiting, stages only what is missing and says which is which', () => {
    const { calls, states } = run({ '@scope/core': 'public', '@scope/kit': 'staged' });
    expect(states).toEqual({ core: 'public', kit: 'waiting', lone: 'staged', slides: 'staged' });
    // Whether a version is waiting is only known by asking npm to take it.
    expect(calls.map((call) => call.name)).toEqual(['@scope/kit', '@scope/lone', '@scope/slides']);
  });

  it('with all of them public, stages nothing', () => {
    const { calls, states } = run(Object.fromEntries(NAMES.map((name) => [name, 'public'])));
    expect(calls).toEqual([]);
    expect(new Set(Object.values(states))).toEqual(new Set(['public']));
  });

  it('reports a version public when npm says so, though the question before staging did not', () => {
    expect(run({ '@scope/core': 'unseen' }).states.core).toBe('public');
  });

  it('does not stage what depends on a package that failed, and goes on with the rest', () => {
    const { calls, outcomes, states } = run({ '@scope/kit': 'refuses' });
    expect(states).toEqual({ core: 'staged', kit: 'failed', lone: 'staged', slides: 'blocked' });
    expect(calls.map((call) => call.name)).toEqual(['@scope/core', '@scope/kit', '@scope/lone']);
    expect(outcomes.find((one) => one.state === 'blocked').detail).toContain('@scope/kit');
  });

  it('does not stage a tarball whose manifest is wrong', () => {
    const { effects, calls } = world({});
    // As npm would pack the folder: the ranges as they are written.
    const pack = (pkg) => ({ ...effects.pack(pkg), manifest: manifestToPack(pkg.manifest, { version: '1.2.3', gitHead: SHA, names: NAMES }) });
    const outcomes = stageAll({ packages: [core, kit], version: '1.2.3', tag: 'latest', gitHead: SHA, effects: { ...effects, pack } });
    expect(outcomes.map((one) => one.state)).toEqual(['staged', 'failed']);
    expect(outcomes[1].detail).toContain('workspace:^');
    expect(calls.map((call) => call.name)).toEqual(['@scope/core']);
  });

  it('does not stage a dev build packed while the other package still said the stable version', () => {
    const version = '1.2.3-dev.7.0123456';
    const { effects, calls } = world({}, version);
    // The other package's folder was not carrying the release when this one was packed.
    const pack = (pkg) => ({ ...effects.pack(pkg), manifest: asPnpmPacks(manifestToPack(pkg.manifest, { version, gitHead: SHA, names: NAMES }), '1.2.3') });
    const outcomes = stageAll({ packages: [core, kit], version, tag: 'dev', gitHead: SHA, effects: { ...effects, pack } });
    expect(outcomes.map((one) => one.state)).toEqual(['staged', 'failed']);
    expect(outcomes[1].detail).toContain('as `1.2.3`, not 1.2.3-dev.7.0123456');
    expect(calls).toHaveLength(1);
  });

  it('fails a package that does not pack', () => {
    const { effects } = world({});
    const outcomes = stageAll({
      packages: [core],
      version: '1.2.3',
      tag: 'latest',
      gitHead: SHA,
      effects: { ...effects, pack: () => { throw new Error('no dist'); } },
    });
    expect(outcomes).toEqual([{ name: '@scope/core', version: '1.2.3', state: 'failed', detail: 'it did not pack: no dist' }]);
  });

  it('on a dry run packs and checks each, and asks npm to stage nothing', () => {
    const { calls, outcomes, states } = run({ '@scope/core': 'public' }, { dryRun: true });
    expect(calls).toEqual([]);
    expect(states).toEqual({ core: 'public', kit: 'would-stage', lone: 'would-stage', slides: 'would-stage' });
    expect(outcomes[1].detail).toBe('npm stage publish scope-kit-1.2.3.tgz --tag latest  (2 files)');
  });

  it('stages a dev build of every package at one dev version, under dev', () => {
    const version = '1.2.3-dev.7.0123456';
    const { calls, outcomes } = run({}, { version, tag: 'dev' });
    expect(outcomes.every((one) => one.state === 'staged' && one.version === version)).toBe(true);
    expect(calls.every((call) => call.tarball.endsWith(`-${version}.tgz`) && call.tag === 'dev')).toBe(true);
  });
});

describe('tagDecision', () => {
  const publicAt = (names) => names.map((name) => ({ name, version: '1.2.3', state: 'public' }));
  const facts = (more = {}) => ({ tag: 'latest', tagExists: () => false, gitHeadOf: () => SHA, ...more });

  it('tags the commit npm recorded, once every package is public', () => {
    expect(tagDecision(publicAt(NAMES), facts())).toMatchObject({ needsTag: true, sha: SHA });
  });

  it.each(['staged', 'waiting', 'failed', 'blocked', 'would-stage'])('does not tag while one package is %s', (state) => {
    const outcomes = publicAt(NAMES);
    outcomes[2].state = state;
    const decision = tagDecision(outcomes, facts());
    expect(decision.needsTag).toBe(false);
    expect(decision.reason).toContain('@scope/lone');
  });

  it('does not tag twice, or tag a dev build', () => {
    expect(tagDecision(publicAt(NAMES), facts({ tagExists: () => true })).needsTag).toBe(false);
    expect(tagDecision(publicAt(NAMES), facts({ tag: 'dev' })).needsTag).toBe(false);
  });

  it('leaves the tag to a person when the packages were staged from different commits', () => {
    const decision = tagDecision(publicAt(NAMES), facts({ gitHeadOf: (name) => (name === '@scope/kit' ? OTHER : SHA) }));
    expect(decision.needsTag).toBe(false);
    expect(decision.reason).toContain('yours to make');
    expect(decision.reason).toContain(OTHER);
  });

  it('does not tag when npm recorded no commit', () => {
    expect(tagDecision(publicAt(NAMES), facts({ gitHeadOf: () => '' })).needsTag).toBe(false);
  });
});

describe('summarise', () => {
  it('says of each package what happened to it, and approves nothing it did not stage', () => {
    const { outcomes } = run({ '@scope/core': 'public', '@scope/kit': 'refuses', '@scope/lone': 'staged' });
    const text = summarise(outcomes);
    expect(text).toContain('**@scope/core@1.2.3** is already public');
    expect(text).toContain('**Failed** to stage **@scope/kit@1.2.3**');
    expect(text).toContain('**@scope/lone@1.2.3** is already staged and waiting');
    expect(text).toContain('Did not stage **@scope/slides@1.2.3**: it depends on @scope/kit');
    expect(text).not.toContain('npm stage approve');
  });

  it('gives the approval command for what it staged', () => {
    expect(summarise(run({}).outcomes)).toContain('npm stage approve stg_core');
  });
});
