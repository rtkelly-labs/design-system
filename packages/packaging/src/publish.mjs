#!/usr/bin/env node
/**
 * Stage every published package on npm, at the one version, in one run.
 *
 * `publish-package.yml` runs this and holds the permissions; everything it
 * decides for a package is decided here, so it can be tested and run without
 * the workflow. Nothing here makes a version public: `npm stage publish` puts it
 * where nobody can install it until a maintainer approves it with 2FA.
 *
 *   node packages/packaging/src/publish.mjs plan
 *       Stable only, and needs no install. Asks the registry which packages are
 *       public at the version. When all are, says whether `v<version>` is still
 *       to be tagged, and at which commit.
 *
 *   node packages/packaging/src/publish.mjs stage [--dev --pr <number>] [--dry-run]
 *       After `pnpm build`. For each package, after the ones it depends on:
 *       skip it if it is public, pack it, check the packed manifest, stage the
 *       tarball. `--dev` stages `<version>-dev.<pr>.<sha>` under the `dev`
 *       dist-tag. `--dry-run` does everything but the staging, and prints the
 *       command it would have run. It still reads the registry.
 *
 * ## What it holds
 *
 * - **One version.** It refuses to start when the manifests disagree, or break
 *   another rule `manifestProblems` holds.
 * - **The tarball is pnpm's.** npm publishes a `workspace:` range as it is
 *   written, which no consumer can install. pnpm writes the version in, so the
 *   tarball is packed first and npm stages that file. A dev build asks for the
 *   other packages at exactly its own version, because two pull requests' dev
 *   builds are not in any order.
 *   pnpm reads that version from the other package's folder, so every manifest
 *   carries the release while any of them is packed, and is put back after.
 * - **The commit is recorded.** npm adds `gitHead` only when it packs a folder,
 *   so it is written into the packed manifest here. The tag is made from it.
 * - **Each package has its own outcome.** One already public or already staged
 *   is said to be so and the rest go on. One that fails stops the packages that
 *   depend on it and fails the run, after the others have had their turn. A
 *   package is reported staged only when npm said so.
 * - **The tag waits for all of them**, and for them to have been staged from one
 *   commit. Otherwise it is left to a person.
 *
 * The credential cannot list what is staged, so a version already waiting for
 * approval is only visible as npm's refusal to take it twice.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pack, withManifests } from './pack.mjs';
import { checkManifests, REPO_ROOT, sharedVersion, siblingDependencies } from './packages.mjs';
import { VERSION } from './version.mjs';

const STABLE = /^\d+\.\d+\.\d+$/;
const RUNTIME_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies'];

/** `<version>-dev.<pr>.<sha>`: which pull request, and which commit of it. */
export function devVersion(version, pr, sha) {
  const base = version.split('-')[0];
  if (!STABLE.test(base)) throw new Error(`"${version}" is not a version to make a dev build of.`);
  if (pr !== undefined && pr !== '' && !/^\d+$/.test(String(pr))) throw new Error(`"${pr}" is not a pull request number.`);
  if (!/^[0-9a-f]{7,40}$/.test(sha ?? '')) throw new Error(`"${sha}" is not a commit.`);
  return `${base}-dev.${pr || 0}.${sha.slice(0, 7)}`;
}

/** What is staged: the version, and the dist-tag it goes under. */
export function releaseOf(version, { dev = false, pr, sha } = {}) {
  if (dev) return { version: devVersion(version, pr, sha), tag: 'dev' };
  if (!STABLE.test(version)) throw new Error(`"${version}" is not a stable version. Stage a prerelease with --dev.`);
  return { version, tag: 'latest' };
}

/**
 * The `package.json` that is packed, from the one in the repository.
 *
 * @param {Record<string, any>} manifest
 * @param {object} release
 * @param {string} release.version
 * @param {string} release.gitHead the commit being staged
 * @param {string[]} release.names the published packages
 */
export function manifestToPack(manifest, { version, gitHead, names }) {
  const next = { ...manifest, version, gitHead };
  // A stable release keeps the range as written. A prerelease is pinned: `workspace:*` packs as the exact version.
  if (!STABLE.test(version)) {
    for (const { field, name } of siblingDependencies(manifest, names)) next[field] = { ...next[field], [name]: 'workspace:*' };
  }
  return next;
}

/**
 * What is wrong with a packed manifest, for the release it is meant to be.
 * @param {Record<string, any>} packed the `package.json` inside the tarball
 */
export function packedProblems(packed, { name, version, gitHead, names }) {
  const problems = [];
  if (packed.name !== name) problems.push(`the tarball is ${packed.name}, not ${name}`);
  if (packed.version !== version) problems.push(`the tarball is version ${packed.version}, not ${version}`);
  if (packed.gitHead !== gitHead) problems.push(`the tarball records commit ${packed.gitHead}, not ${gitHead}`);
  if (packed.private) problems.push('the tarball is marked private');
  for (const field of [...RUNTIME_FIELDS, 'devDependencies']) {
    for (const [dependency, range] of Object.entries(packed[field] ?? {})) {
      if (String(range).startsWith('workspace:')) problems.push(`\`${field}\` still asks for ${dependency} as \`${range}\``);
    }
  }
  const wanted = STABLE.test(version) ? [`^${version}`, `~${version}`, version] : [version];
  for (const { field, name: dependency, range } of siblingDependencies(packed, names)) {
    if (!wanted.includes(range)) problems.push(`\`${field}\` asks for ${dependency} as \`${range}\`, not ${wanted[0]}: the packages are released together`);
  }
  return problems;
}

/**
 * What npm's output says happened to a `npm stage publish`.
 * @param {number} status its exit code
 * @param {string} log everything it printed
 * @returns {{ state: 'staged' | 'waiting' | 'public' | 'failed', stageId?: string }}
 */
export function readStageResult(status, log) {
  if (status === 0) {
    const ids = [...log.matchAll(/\(staged with id ([^)]+)\)/g)];
    // Staged without a line saying so is not something to report as staged.
    if (!ids.length && !/\(staged\)/.test(log)) return { state: 'failed' };
    return { state: 'staged', stageId: ids.at(-1)?.[1] };
  }
  // The registry's public index has it, and the question asked before staging did not see it.
  if (/cannot publish over the previously published/i.test(log)) return { state: 'public' };
  // Staged versions share the version index with public ones.
  if (/E409|EPUBLISHCONFLICT|already (staged|exists|been staged|been published)|cannot stage over/i.test(log)) return { state: 'waiting' };
  return { state: 'failed' };
}

/**
 * @typedef {object} Outcome
 * @property {string} name
 * @property {string} version
 * @property {'public' | 'staged' | 'waiting' | 'failed' | 'blocked' | 'would-stage'} state
 * @property {string} [stageId]
 * @property {string} [detail] why it failed or was blocked, or the command a dry run would have run
 */

/**
 * Take each package through to an outcome, in the order given.
 *
 * @param {object} run
 * @param {{ name: string, manifest: Record<string, any> }[]} run.packages in dependency order
 * @param {string} run.version
 * @param {string} run.tag
 * @param {string} run.gitHead
 * @param {boolean} [run.dryRun]
 * @param {object} run.effects everything that touches the world
 * @param {(name: string, version: string) => boolean} run.effects.isPublic
 * @param {(pkg: any) => { tarball: string, files: string[], manifest: any }} run.effects.pack packs it as the
 *   release: every `package.json` already says what `manifestToPack` says
 * @param {(pkg: any, tarball: string, tag: string) => { status: number, log: string }} run.effects.stage
 * @returns {Outcome[]}
 */
export function stageAll({ packages, version, tag, gitHead, dryRun = false, effects }) {
  const names = packages.map((one) => one.name);
  /** @type {Outcome[]} */
  const outcomes = [];
  for (const pkg of packages) {
    const outcome = (state, more = {}) => outcomes.push({ name: pkg.name, version, state, ...more });
    const stopped = siblingDependencies(pkg.manifest, names)
      .map((dep) => outcomes.find((one) => one.name === dep.name))
      .find((one) => one && (one.state === 'failed' || one.state === 'blocked'));
    if (stopped) {
      outcome('blocked', { detail: `it depends on ${stopped.name}, which was not staged` });
      continue;
    }
    if (effects.isPublic(pkg.name, version)) {
      outcome('public');
      continue;
    }
    let packed;
    try {
      packed = effects.pack(pkg);
    } catch (error) {
      outcome('failed', { detail: `it did not pack: ${error.message}` });
      continue;
    }
    const problems = packedProblems(packed.manifest, { name: pkg.name, version, gitHead, names });
    if (problems.length) {
      outcome('failed', { detail: problems.join('; ') });
      continue;
    }
    if (dryRun) {
      outcome('would-stage', { detail: `npm stage publish ${path.basename(packed.tarball)} --tag ${tag}  (${packed.files.length} files)` });
      continue;
    }
    const { status, log } = effects.stage(pkg, packed.tarball, tag);
    const result = readStageResult(status, log);
    outcome(result.state, result.stageId ? { stageId: result.stageId } : result.state === 'failed' ? { detail: 'npm refused it; its output is above' } : {});
  }
  return outcomes;
}

/**
 * Whether `v<version>` is to be made now, and where.
 *
 * @param {Outcome[]} outcomes
 * @param {object} facts
 * @param {string} facts.tag the dist-tag
 * @param {() => boolean} facts.tagExists
 * @param {(name: string, version: string) => string} facts.gitHeadOf the commit npm recorded for a public version
 * @returns {{ needsTag: boolean, sha?: string, reason: string }}
 */
export function tagDecision(outcomes, { tag, tagExists, gitHeadOf }) {
  if (tag !== 'latest') return { needsTag: false, reason: 'a dev build is not tagged' };
  const waiting = outcomes.filter((one) => one.state !== 'public');
  if (waiting.length) return { needsTag: false, reason: `not every package is public yet: ${waiting.map((one) => one.name).join(', ')}` };
  const { version } = outcomes[0];
  if (tagExists()) return { needsTag: false, reason: `v${version} exists` };
  const heads = new Map(outcomes.map((one) => [one.name, gitHeadOf(one.name, one.version)]));
  const commits = new Set(heads.values());
  if (commits.size !== 1 || !/^[0-9a-f]{40}$/.test([...commits][0])) {
    return {
      needsTag: false,
      reason:
        `the packages were not staged from one commit (${[...heads].map(([name, sha]) => `${name}: ${sha || 'none recorded'}`).join(', ')}), ` +
        `so v${version} is yours to make: \`git tag v${version} <commit> && git push origin v${version}\``,
    };
  }
  return { needsTag: true, sha: [...commits][0], reason: `every package is public at ${version}` };
}

/** What happened, for the run's summary. One paragraph a package. */
export function summarise(outcomes) {
  const fence = '```';
  return outcomes
    .map(({ name, version, state, stageId, detail }) => {
      const id = `**${name}@${version}**`;
      switch (state) {
        case 'staged':
          return `Staged ${id}. It is not public until a maintainer approves it with 2FA:\n${fence}\nnpm stage approve ${stageId ?? '<stage-id>'}\n${fence}\n\`npm stage list ${name}\` shows what is waiting.`;
        case 'waiting':
          return `${id} is already staged and waiting for approval. \`npm stage list ${name}\` shows its id.`;
        case 'public':
          return `${id} is already public.\n${fence}\npnpm add ${name}@${version}\n${fence}`;
        case 'would-stage':
          return `Would stage ${id}: \`${detail}\``;
        case 'blocked':
          return `Did not stage ${id}: ${detail}.`;
        default:
          return `**Failed** to stage ${id}: ${detail}.`;
      }
    })
    .join('\n\n');
}

/* ------------------------------------------------------------------ *
 * The command. Everything above is told what the world is; this asks it.
 * ------------------------------------------------------------------ */

const quiet = (command, args, cwd = REPO_ROOT) => {
  try {
    return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

/** No answer from the registry counts as "not public": staging then asks again, and npm refuses a version it has. */
const isPublic = (name, version) => quiet('npm', ['view', `${name}@${version}`, 'version']) === version;
const gitHeadOf = (name, version) => quiet('npm', ['view', `${name}@${version}`, 'gitHead']);
const tagExists = (version) => quiet('git', ['ls-remote', '--tags', 'origin', `refs/tags/v${version}`]) !== '';

/** A step output, for the workflow. Printed when there is no workflow. */
function output(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
  else console.log(`\n${lines.join('\n')}`);
}

function report(outcomes, decision) {
  const text = `${summarise(outcomes)}${decision ? `\n\nTag: ${decision.needsTag ? `v${outcomes[0].version} is to be made at ${decision.sha}` : decision.reason}.` : ''}`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  console.log(`\n${text}`);
  if (decision?.reason.includes('yours to make')) console.log(`::warning::${decision.reason}`);
}

function main() {
  const [command, ...flags] = process.argv.slice(2);
  const flag = (name) => flags.includes(name);
  const valueOf = (name) => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : undefined);

  const { packages, problems } = checkManifests();
  if (problems.length) {
    console.error(`Nothing is staged while a published package breaks a rule:\n${problems.map((one) => `  - ${one}`).join('\n')}`);
    process.exit(1);
  }
  const shared = sharedVersion(packages).version;
  if (!VERSION.test(shared)) {
    console.error(`"${shared}" is not a version.`);
    process.exit(1);
  }

  if (command === 'plan') {
    const { version, tag } = releaseOf(shared);
    const missing = packages.filter((pkg) => !isPublic(pkg.name, version));
    for (const pkg of packages) console.log(`${pkg.name}@${version}: ${missing.includes(pkg) ? 'not public' : 'public'}`);
    if (missing.length) {
      output({ version, 'all-public': 'false' });
      return;
    }
    /** @type {Outcome[]} */
    const outcomes = packages.map((pkg) => ({ name: pkg.name, version, state: 'public' }));
    const decision = tagDecision(outcomes, { tag, tagExists: () => tagExists(version), gitHeadOf });
    report(outcomes, decision);
    output({ version, 'all-public': 'true', 'needs-tag': String(decision.needsTag), sha: decision.sha ?? '' });
    return;
  }

  if (command === 'stage') {
    const dryRun = flag('--dry-run');
    const gitHead = quiet('git', ['rev-parse', 'HEAD']);
    const { version, tag } = releaseOf(shared, { dev: flag('--dev'), pr: valueOf('--pr'), sha: gitHead });
    console.log(`${dryRun ? 'Dry run: would stage' : 'Staging'} ${packages.length} packages at ${version} (dist-tag ${tag}), from ${gitHead}.`);

    const temp = mkdtempSync(path.join(tmpdir(), 'stage-'));
    const names = packages.map((one) => one.name);
    let outcomes;
    try {
      // Every manifest says the release while any of them is packed, and is put back after.
      outcomes = withManifests(
        packages.map((one) => one.dir),
        (manifest) => manifestToPack(manifest, { version, gitHead, names }),
        () =>
          stageAll({
            packages,
            version,
            tag,
            gitHead,
            dryRun,
            effects: {
              isPublic,
              pack: (pkg) => pack(pkg.dir, temp),
              stage(pkg, tarball) {
                console.log(`\n${pkg.name}: npm stage publish ${path.basename(tarball)} --tag ${tag}`);
                const result = spawnSync('npm', ['stage', 'publish', tarball, '--tag', tag], { cwd: temp, encoding: 'utf8' });
                const log = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}`;
                process.stdout.write(log);
                return { status: result.status ?? 1, log };
              },
            },
          }),
      );
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }

    const decision = dryRun ? null : tagDecision(outcomes, { tag, tagExists: () => tagExists(version), gitHeadOf });
    report(outcomes, decision);
    const staged = outcomes.filter((one) => one.state === 'staged').map(({ name, stageId }) => ({ name, version, stageId: stageId ?? '' }));
    output({ version, staged: JSON.stringify(staged), 'any-staged': String(staged.length > 0), 'needs-tag': String(decision?.needsTag ?? false), sha: decision?.sha ?? '' });

    const lost = outcomes.filter((one) => one.state === 'failed' || one.state === 'blocked');
    if (lost.length) {
      console.error(`\nNot staged: ${lost.map((one) => one.name).join(', ')}. Run it again once that is fixed: what is already staged or public is left alone.`);
      process.exit(1);
    }
    return;
  }

  console.error('Usage: publish.mjs plan | stage [--dev --pr <number>] [--dry-run]');
  process.exit(2);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
