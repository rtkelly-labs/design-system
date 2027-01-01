#!/usr/bin/env node
/**
 * Evidence: every kind of output CI produces, kept per commit, named so a
 * comparison tool (Diffra) can list it and pull the history back.
 *
 * Nothing here is a gate. Every subcommand exits 0 on a missing input or a
 * failed lookup (except `publish` when a release would overflow, which is the
 * one thing that must be loud), and every workflow step that runs it is
 * `continue-on-error`: evidence that can turn a build red is evidence that
 * gets deleted. Sizes in particular are data, never a ceiling (#510).
 *
 * The contract, in docs/operations.md:
 *
 *   - **A part** is one kind of evidence (`bytes`, `import-graph`, `api`,
 *     `walkthrough`, …).
 *   - **A JSON part** is `{ schema, part, meta, contentHash, data }`. `meta` is
 *     the run (sha, ref, event, run id, time) and changes every run;
 *     `contentHash` is sha256 over canonical `data` only, so two runs that
 *     measured the same thing hash the same.
 *   - **Two tiers.** *Ephemeral* — a pull request or merge-queue run: Actions
 *     artifacts `evidence-<part>-<sha>`, 14 days. *Durable* — a push to
 *     `main`: the same artifacts for 7 days (the run page), and then
 *     `evidence-archive.yml` packs every stored part into assets of that
 *     day's prerelease, `evidence-<UTC date>` (`evidence-2027-01-02`; until
 *     the end of 2026 one a week, `evidence-2026-W49`):
 *     `<sha>-<part>.json` for a JSON part, `<sha>-<group>.tar.gz` for the rest
 *     (shards grouped: `snapshots`, `telemetry`, `playwright-report`), and
 *     `<sha>-manifest-<source>.json` last.
 *   - **Dedupe, content-addressed.** Every run compares each part's hash with
 *     its base's manifest — the merge base on a PR, the queue's base, the
 *     previous main commit on a push — and records `sameAs: <main sha>` with
 *     the durable location instead of uploading again. The target is always a
 *     commit that stored the part, so a reader follows at most one hop;
 *     `resolve` still walks a chain, in case. A tag or a dispatch stores
 *     everything. Dedupe fails open.
 *   - **A manifest** per workflow run lists every part that run knows about:
 *     stored, same-as, missing or absent, with its hash and where it lives.
 *
 *   node scripts/evidence.mjs plan --source ci --dir <fragments>
 *        --part bytes=evidence/bytes.json --part api=evidence/api/surface
 *        [--always telemetry-unit=telemetry/] [--complement] [--full]
 *   node scripts/evidence.mjs manifest --source ci --fragments <dir> --out <file>
 *        [--mode smoke|full] [--run-artifacts] [--tested-run <id>]
 *   node scripts/evidence.mjs renders --report <playwright.json> --image <digest> --out tests/__snapshots__/run.json
 *   node scripts/evidence.mjs before --base-sha <sha> --image <digest> --out <dir> --report <file>
 *   node scripts/evidence.mjs walkthrough-index --report <dir> [--run <json>] --out <file>
 *   node scripts/evidence.mjs prune --report <dir> --base-sha <sha> --out <dir>
 *   node scripts/evidence.mjs publish --run-id <id> --sha <sha> --timestamp <iso>
 *     Main only; needs `contents: write` and `gh`.
 *   node scripts/evidence.mjs resolve --part <part> (--sha <main sha> | --manifest <file>) [--source ci] [--repo owner/name]
 *
 * Node built-ins only (plus `gh` and `tar` for `publish`): the manifest and
 * archive jobs run it without an install.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync, inflateRawSync } from 'node:zlib';

/** Bumped when a part's or the manifest's shape changes incompatibly. */
export const SCHEMA = 2;
/** Artifact retention: a superseded PR push's evidence has no lasting value; main's lives in releases. */
export const RETENTION_DAYS = { ephemeral: 14, durable: 7 };
/** GitHub's per-release asset ceiling. `publish` refuses to cross it. */
export const RELEASE_ASSET_LIMIT = 1000;

/**
 * The parts each workflow can produce, so a manifest also says what is
 * *absent* and why. `dedupe: false` marks a part whose content carries timings
 * and so never hashes equal. `json: true` is published as a plain JSON asset;
 * everything else is packed into its group's tarball.
 */
const shards = (prefix, info) => Object.fromEntries([1, 2, 3].map((n) => [`${prefix}-${n}`, { ...info, what: `${info.what}, shard ${n}` }]));
export const KNOWN_PARTS = {
  ci: {
    bytes: { dedupe: true, json: true, job: 'package', what: 'raw/gzip/brotli bytes: shipped CSS, every dist/ file, each consumer import case, each runtime dependency' },
    'import-graph': { dedupe: true, json: true, job: 'package', what: 'what each consumer import case reaches (check:import-graph --list, as JSON)' },
    api: { dedupe: true, job: 'package', what: 'the type surface: every dist/ declaration file and the API report (scripts/api-report.mjs); on a PR, its diff against the merge base (diff.json, diff.md)' },
    score: { dedupe: true, json: true, job: 'score', what: 'DS-Score: the total, every pillar and metric, and the measurements behind them (scripts/score.mjs)' },
    ...shards('snapshots', { dedupe: true, job: 'visual', what: 'tests/__snapshots__ after the visual suite' }),
    'telemetry-unit': { dedupe: false, job: 'unit', what: 'Vitest JSON report and per-test timings' },
    ...shards('telemetry-visual', { dedupe: false, job: 'visual', what: 'visual, a11y and edges Playwright JSON reports and timings' }),
    ...shards('playwright-report', { dedupe: false, job: 'visual', what: 'Playwright HTML report — only when the shard failed' }),
  },
  reports: {
    reports: { dedupe: true, job: 'build', what: 'Design Manifesto and Component Compendium, HTML and PDF; hashed on the HTML and on which PDFs exist (a PDF carries a CreationDate)' },
  },
  walkthrough: {
    walkthrough: { dedupe: true, job: 'walkthrough', what: 'every story on every level, Playwright HTML report; a PR stores only captures its base lacks' },
    'walkthrough-index': { dedupe: false, json: true, job: 'walkthrough', what: 'the walkthrough capture listing (content digests), which capture each story shows on each level, and run summary' },
  },
};
const partInfo = (part) => Object.values(KNOWN_PARTS).find((parts) => part in parts)?.[part] ?? {};

/**
 * Evidence other workflows produce for the same commit, named here so a
 * manifest reader knows where else to look. `pr-evidence.yml` is owned by
 * #495/#511 and writes no manifest of its own.
 */
export const ELSEWHERE = {
  visual: { workflow: 'pr-evidence.yml', artifact: 'evidence-visual-<sha>', what: 'before/after captures for what a PR changes, and both runs\' JSON' },
  'manifest-reports': { workflow: 'reports.yml', artifact: 'evidence-manifest-reports-<sha>' },
  'manifest-walkthrough': { workflow: 'storybook-walkthrough.yml', artifact: 'evidence-manifest-walkthrough-<sha>' },
  'manifest-ci': { workflow: 'ci.yml', artifact: 'evidence-manifest-ci-<sha>' },
};

/** `evidence-<part>-<sha>`: the one naming rule every artifact follows. */
export const artifactName = (part, sha) => `evidence-${part}-${sha}`;

/** Sharded parts share one release asset: `snapshots-2` lives in `snapshots`. */
export const assetGroup = (part) => (part.startsWith('telemetry-') ? 'telemetry' : part.replace(/-\d+$/, ''));

/** A part's durable home: the release, the asset, and its folder inside a tarball. */
export function durableLocation(part, sha, release) {
  if (partInfo(part).json) return { release, asset: `${sha}-${part}.json`, member: null };
  return { release, asset: `${sha}-${assetGroup(part)}.tar.gz`, member: `${part}/` };
}

/** `evidence-2027-01-02`: the UTC day of a commit, the release its evidence goes to. */
export const releaseTag = (date) => `evidence-${date.toISOString().slice(0, 10)}`;

/** `evidence-2026-W49`: the ISO week of a commit, where its evidence went before releases were daily. Only read. */
export function weeklyReleaseTag(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `evidence-${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Every release a commit of these dates can be in, likeliest first: its day,
 * its week from before releases were daily, and the neighbours of both.
 */
export function releaseTagsFor(dates) {
  const shifted = (days) => dates.map((date) => new Date(date.getTime() + days * 86400000));
  return [
    ...new Set([
      ...shifted(0).map(releaseTag),
      ...shifted(0).map(weeklyReleaseTag),
      ...[1, -1].flatMap(shifted).map(releaseTag),
      ...[7, -7].flatMap(shifted).map(weeklyReleaseTag),
    ]),
  ];
}

/** JSON with object keys sorted at every depth, so equal data serialises equally. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export const sha256 = (input) => createHash('sha256').update(input).digest('hex');

/** The hash of a part's `data` — never of its envelope, which changes every run. */
export const contentHash = (data) => `sha256:${sha256(canonical(data))}`;

/** The commit evidence is filed under: the PR head on a pull request, the run's sha otherwise. */
export function evidenceSha(env = process.env, event = readEvent(env)) {
  if (env.EVIDENCE_SHA) return env.EVIDENCE_SHA;
  return event?.pull_request?.head?.sha ?? env.GITHUB_SHA ?? gitHead();
}

function gitHead() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

function readEvent(env = process.env) {
  try {
    return env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')) : null;
  } catch {
    return null;
  }
}

/** Who produced this, when, from what. Locally most of it is null, which is honest. */
export function runMeta(env = process.env, now = new Date()) {
  return {
    sha: evidenceSha(env),
    ref: env.GITHUB_REF ?? null,
    event: env.GITHUB_EVENT_NAME ?? 'local',
    repository: env.GITHUB_REPOSITORY ?? null,
    workflow: env.GITHUB_WORKFLOW ?? null,
    runId: env.GITHUB_RUN_ID ?? null,
    runAttempt: env.GITHUB_RUN_ATTEMPT ?? null,
    commitTime: env.EVIDENCE_COMMIT_TIME || null,
    generatedAt: now.toISOString(),
  };
}

/** A JSON part: the run it came from, and a hash of what it says. */
export function envelope(part, data, env = process.env, now = new Date()) {
  return { schema: SCHEMA, part, meta: runMeta(env, now), contentHash: contentHash(data), data };
}

export function writePart(file, part, data, env = process.env) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(envelope(part, data, env), null, 2)}\n`);
}

/**
 * `writePart` for a script that is also a gate (`check:import-graph`): an
 * evidence directory that cannot be written is a warning, never the gate's
 * verdict. Returns whether the part was written. `warn` is for a script whose
 * standard output is its report.
 */
export function writePartSafely(file, part, data, env = process.env, warn = console.log) {
  try {
    writePart(file, part, data, env);
    return true;
  } catch (error) {
    warn(`::warning::evidence ${part}: not written to ${file}: ${error.message}`);
    return false;
  }
}

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .flatMap((name) => {
      const full = path.join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    })
    .sort();
}

/**
 * A directory's content as one hash: sha256 over every `path\tsha256` line,
 * paths relative and sorted. `exclude` drops files from the identity;
 * `nameOnly` keeps a file's presence in it but not its bytes — a PDF carries a
 * CreationDate, but a report set missing its PDF is not the complete set.
 */
export function hashDirectory(dir, { exclude = () => false, nameOnly = () => false } = {}) {
  const files = walk(dir)
    .map((full) => path.relative(dir, full).split(path.sep).join('/'))
    .filter((rel) => !exclude(rel))
    .map((rel) => ({ path: rel, sha256: nameOnly(rel) ? 'present' : sha256(readFileSync(path.join(dir, rel))) }));
  const listing = files.map((f) => `${f.path}\t${f.sha256}`).join('\n');
  return { hash: `sha256:${sha256(listing)}`, files };
}

/** A part's content hash by what is on disk: a JSON part carries its own; anything else is hashed. */
export function hashOf(target, options = {}) {
  if (!existsSync(target)) return null;
  if (statSync(target).isDirectory()) return hashDirectory(target, options).hash;
  if (target.endsWith('.json')) {
    try {
      const parsed = JSON.parse(readFileSync(target, 'utf8'));
      if (parsed && typeof parsed.contentHash === 'string') return parsed.contentHash;
    } catch {
      /* not a part envelope — hash the bytes */
    }
  }
  return `sha256:${sha256(readFileSync(target))}`;
}

/**
 * Where a base entry's content durably lives, or null if it does not: a
 * stored entry lives at the base; a same-as entry already names its target.
 * An entry with no release (an ephemeral run's) is no target.
 */
function targetOf(entry, baseSha) {
  if (!entry?.release || !entry.asset) return null;
  if (entry.status === 'stored') return { sha: baseSha, release: entry.release, asset: entry.asset, member: entry.member ?? null };
  if (entry.status === 'same-as' && entry.sameAs) return { sha: entry.sameAs, release: entry.release, asset: entry.asset, member: entry.member ?? null };
  return null;
}

/**
 * Store, or point at the base. The rule, and the whole of the dedupe:
 *
 *   - `full` (a tag, a dispatch) or a part marked never-dedupe: store.
 *   - No hash (the part was not produced): absent.
 *   - The base's manifest records the same hash and a durable location for
 *     it: same-as, pointing where the base points — the base itself if it
 *     stored the part, its target if it was itself same-as — so the pointer is
 *     one hop from a stored part.
 *   - Anything else — no base, no entry, a different hash: store.
 */
export function planPart({ part, hash, full, dedupe = true, base = null }) {
  if (!hash) return { part, status: 'absent', store: false };
  if (full || !dedupe) return { part, status: 'stored', store: true, contentHash: hash };
  const entry = base?.manifest?.parts?.[part];
  const target = entry && entry.contentHash === hash ? targetOf(entry, base.sha) : null;
  if (target) return { part, status: 'same-as', store: false, contentHash: hash, sameAs: target.sha, release: target.release, asset: target.asset, member: target.member };
  return { part, status: 'stored', store: true, contentHash: hash };
}

/**
 * What a partially stored part (the walkthrough's PR captures) is completed
 * by: wherever the base's full set durably lives — the base's own target
 * when the base pointed elsewhere.
 */
export function complementTarget(part, base) {
  return targetOf(base?.manifest?.parts?.[part], base?.sha);
}

/** Ephemeral (PR, queue) or durable (everything else; only main pushes are published). */
export const tierOf = (eventName) => (['pull_request', 'pull_request_target', 'merge_group'].includes(eventName) ? 'ephemeral' : 'durable');

/**
 * Whether `evidence-archive.yml` publishes this run: a push to `main`, or the
 * daily walkthrough, which a schedule starts there. A
 * tag or dispatch run is durable in what it stores, but nothing publishes it,
 * so its manifest names no release asset that will never exist.
 */
export const publishedRun = (env = process.env) => ['push', 'schedule'].includes(env.GITHUB_EVENT_NAME) && env.GITHUB_REF === 'refs/heads/main';

/** One run's manifest, from the per-part fragments its jobs wrote. */
export function buildManifest({ source, fragments, meta, mode, storage = 'durable', release = null, uploaded = null, tested = null }) {
  const known = KNOWN_PARTS[source] ?? {};
  const parts = {};
  for (const name of Object.keys(known)) {
    parts[name] = { status: 'absent', dedupe: known[name].dedupe, job: known[name].job, what: known[name].what };
  }
  for (const fragment of fragments) {
    const info = known[fragment.part] ?? {};
    const entry = {
      status: fragment.status,
      contentHash: fragment.contentHash ?? null,
      dedupe: info.dedupe ?? fragment.dedupe ?? true,
      job: info.job ?? fragment.job ?? null,
      what: info.what ?? fragment.what ?? null,
    };
    if (fragment.status === 'same-as') Object.assign(entry, { sameAs: fragment.sameAs, release: fragment.release, asset: fragment.asset, member: fragment.member ?? null });
    if (fragment.complementOf) entry.complementOf = fragment.complementOf;
    parts[fragment.part] = entry;
  }
  // What the run actually uploaded, when the API could say. A part with no
  // fragment that is there (telemetry, a failure report) is stored; a part
  // planned as stored that is not there failed to upload, and says so.
  if (uploaded) {
    for (const [name, entry] of Object.entries(parts)) {
      const artifact = artifactName(name, meta.sha);
      if (entry.status === 'absent' && uploaded.has(artifact)) entry.status = 'stored';
      else if (entry.status === 'stored' && !uploaded.has(artifact)) entry.status = 'missing';
    }
  }
  // On `main` after the merge queue, the suites ran in the queue's run of this
  // same commit, not in this one. What only a run of the suites produces (the
  // never-deduplicated parts) is taken from there, and `runId` says so.
  if (tested) {
    for (const [name, entry] of Object.entries(parts)) {
      if (entry.status !== 'absent' || entry.dedupe || !tested.uploaded.has(artifactName(name, meta.sha))) continue;
      Object.assign(entry, { status: 'stored', runId: tested.runId });
    }
  }
  for (const [name, entry] of Object.entries(parts)) {
    if (entry.status !== 'stored') continue;
    entry.artifact = artifactName(name, meta.sha);
    if (storage === 'durable' && release) Object.assign(entry, durableLocation(name, meta.sha, release));
  }
  return {
    schema: SCHEMA,
    kind: 'evidence-manifest',
    source,
    mode,
    storage,
    release: storage === 'durable' ? release : null,
    meta,
    retentionDays: RETENTION_DAYS[storage],
    parts,
    elsewhere: Object.fromEntries(
      Object.entries(ELSEWHERE)
        .filter(([name]) => name !== `manifest-${source}`)
        .map(([name, value]) => [name, { ...value, artifact: value.artifact.replace('<sha>', meta.sha) }]),
    ),
  };
}

/**
 * Follow `sameAs` from `sha` to the commit that stored `part`, returning its
 * durable location. `load(sha)` returns that commit's manifest or null.
 * Writers keep chains at one hop; this tolerates longer ones and refuses a cycle.
 */
export async function resolve(part, sha, load, limit = 20) {
  const seen = new Set();
  let current = sha;
  for (let i = 0; i < limit; i++) {
    if (seen.has(current)) throw new Error(`sameAs cycle at ${current} for ${part}`);
    seen.add(current);
    const manifest = await load(current);
    const entry = manifest?.parts?.[part];
    if (!entry) return null;
    if (entry.status === 'stored') {
      return { sha: current, release: entry.release ?? null, asset: entry.asset ?? null, member: entry.member ?? null, artifact: entry.artifact ?? artifactName(part, current) };
    }
    if (entry.status !== 'same-as') return null;
    current = entry.sameAs;
  }
  throw new Error(`sameAs chain for ${part} longer than ${limit}`);
}

/**
 * Which assets one main run publishes: a JSON part as itself, every other
 * stored part into its group's tarball, the manifest last. Pure, so the asset
 * count — the thing that must never cross the release limit — is testable.
 */
export function publishPlan(manifest) {
  const sha = manifest.meta.sha;
  const json = [];
  const groups = new Map();
  for (const [part, entry] of Object.entries(manifest.parts)) {
    if (entry.status !== 'stored' || !entry.asset) continue;
    if (entry.member === null || entry.member === undefined) json.push({ part, asset: entry.asset });
    else groups.set(entry.asset, [...(groups.get(entry.asset) ?? []), part]);
  }
  return {
    json,
    tarballs: [...groups].map(([asset, members]) => ({ asset, members: members.sort() })),
    manifest: `${sha}-manifest-${manifest.source}.json`,
    count: json.length + groups.size + 1,
  };
}

/* ------------------------------------------------------------------ *
 * GitHub lookups. Every one fails open: null, and the part is stored.
 * ------------------------------------------------------------------ */

async function github(pathname) {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  if (!process.env.GITHUB_REPOSITORY) return null;
  try {
    const response = await fetch(`${api}/repos/${process.env.GITHUB_REPOSITORY}${pathname}`, {
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
      },
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** A raw file at a commit, or null. */
export async function fetchFileAt(file, sha) {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  if (!process.env.GITHUB_REPOSITORY) return null;
  try {
    const response = await fetch(`${api}/repos/${process.env.GITHUB_REPOSITORY}/contents/${file.split('/').map(encodeURIComponent).join('/')}?ref=${sha}`, {
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), accept: 'application/vnd.github.raw+json' },
    });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/**
 * A release asset's bytes, or null. The repository is public, so the plain
 * download URL needs no token — and sending one would follow the redirect to
 * storage with it attached.
 */
export async function fetchAsset(release, asset) {
  const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  if (!process.env.GITHUB_REPOSITORY) return null;
  try {
    const response = await fetch(`${server}/${process.env.GITHUB_REPOSITORY}/releases/download/${release}/${asset}`);
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/** The commit a run is compared with: merge base on a PR, queue base, previous main commit on a push. */
async function baseSha(event, eventName) {
  if (eventName === 'merge_group') return event?.merge_group?.base_sha ?? null;
  if (eventName === 'push') return event?.before && !/^0+$/.test(event.before) ? event.before : null;
  const pr = event?.pull_request;
  if (!pr) return null;
  const compare = await github(`/compare/${pr.base.sha}...${pr.head.sha}`);
  return compare?.merge_base_commit?.sha ?? pr.base.sha;
}

/** Whether a run stores everything regardless of its base: a tag, a dispatch, or `--full`. */
export const storesEverything = (env = process.env) =>
  (env.GITHUB_REF ?? '').startsWith('refs/tags/') || ['workflow_dispatch', 'local'].includes(env.GITHUB_EVENT_NAME ?? 'local');

/** The merge base of this run's PR or queue entry (or the previous main commit), or null. */
export async function baseFor(env = process.env) {
  if (storesEverything(env)) return null;
  return baseSha(readEvent(env), env.GITHUB_EVENT_NAME);
}

/**
 * A main commit's manifest from its release. Which release is not recorded
 * anywhere a sha alone can reach, so it is derived from the commit's dates and
 * the neighbouring ones are tried: a commit made just before midnight can be
 * published in the next day's release.
 */
export async function loadManifest(sha, source) {
  const commit = await github(`/commits/${sha}`);
  const dates = [commit?.commit?.committer?.date, commit?.commit?.author?.date].filter(Boolean).map((d) => new Date(d));
  for (const tag of releaseTagsFor(dates)) {
    const bytes = await fetchAsset(tag, `${sha}-manifest-${source}.json`);
    if (!bytes) continue;
    try {
      const parsed = JSON.parse(bytes.toString('utf8'));
      if (parsed.kind === 'evidence-manifest') return parsed;
    } catch {
      /* try the next release */
    }
  }
  return null;
}

/** A JSON part of a main commit, following `sameAs` to whichever commit stored it. */
export async function loadDurableJson(part, sha, source) {
  const found = await resolve(part, sha, (at) => loadManifest(at, source)).catch(() => null);
  if (!found?.release || !found.asset) return null;
  const bytes = await fetchAsset(found.release, found.asset);
  try {
    return bytes ? JSON.parse(bytes.toString('utf8')) : null;
  } catch {
    return null;
  }
}

/**
 * One file out of a `.tar.gz` asset, or null. Enough of ustar for what
 * `tar -czf` writes here: regular files, the `prefix` field, and long
 * names as GNU tar (`L`) or bsdtar (pax `path=`) records them. `name` is matched without a leading `./`.
 */
export function tarMember(gz, name) {
  const tar = gunzipSync(gz);
  const text = (from, to) => tar.subarray(from, to).toString('utf8').replace(/\0.*$/s, '');
  let longName = null;
  for (let at = 0; at + 512 <= tar.length; ) {
    if (tar[at] === 0) break;
    const size = Number.parseInt(text(at + 124, at + 136).trim() || '0', 8);
    const type = String.fromCharCode(tar[at + 156]);
    const body = tar.subarray(at + 512, at + 512 + size);
    const prefix = text(at + 345, at + 500);
    const entry = (longName ?? (prefix ? `${prefix}/${text(at, at + 100)}` : text(at, at + 100))).replace(/^\.\//, '');
    longName = null;
    if (type === 'L') longName = body.toString('utf8').replace(/\0.*$/s, '');
    else if (type === 'x') longName = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1] ?? null;
    else if ((type === '0' || type === '\0') && entry === name) return Buffer.from(body);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return null;
}

/**
 * A file inside a main commit's tarball part (`api`, `snapshots-1`, …),
 * following `sameAs` to whichever commit stored it. `file` is relative to
 * the part's folder, e.g. `surface/report.d.ts` in `api`.
 */
export async function loadDurableFile(part, sha, source, file) {
  const found = await resolve(part, sha, (at) => loadManifest(at, source)).catch(() => null);
  if (!found?.release || !found.asset || !found.member) return null;
  const bytes = await fetchAsset(found.release, found.asset);
  if (!bytes) return null;
  try {
    return tarMember(bytes, `${found.member}${file}`)?.toString('utf8') ?? null;
  } catch {
    return null;
  }
}

/**
 * What a shard's set of renders holds, from the run's Playwright report: the
 * image that drew it and every case, in the report's own shape with nothing that
 * changes between runs. Null when a case failed or nothing ran: such a set is
 * kept as evidence, and never used as a "before".
 */
export function completeRun(report, image) {
  if (!image || !report || report.errors?.length) return null;
  let tests = 0;
  let failed = false;
  const strip = (suite) => ({
    title: suite.title,
    suites: (suite.suites ?? []).map(strip),
    specs: (suite.specs ?? []).map((spec) => ({
      title: spec.title,
      tests: (spec.tests ?? []).map((t) => {
        tests++;
        failed ||= t.status === 'unexpected';
        return { projectName: t.projectName, status: t.status === 'skipped' ? 'skipped' : 'expected' };
      }),
    })),
  });
  const suites = (report.suites ?? []).map(strip);
  return tests && !failed ? { image, suites } : null;
}

/** Every shard's `run.json` as one report, or null unless all of them are there and came from `image`. */
export function mergeRuns(runs, image) {
  if (!runs.length || runs.some((r) => !r?.suites || r.image !== image)) return null;
  return { suites: runs.flatMap((r) => r.suites) };
}

/* ------------------------------------------------------------------ *
 * Subcommands.
 * ------------------------------------------------------------------ */

const pairs = (values = []) =>
  values.map((value) => {
    const at = value.indexOf('=');
    return [value.slice(0, at), value.slice(at + 1)];
  });

function output(key, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
}

async function plan(values) {
  const event = readEvent();
  const eventName = process.env.GITHUB_EVENT_NAME ?? 'local';
  const full = values.full || storesEverything();
  const sha = evidenceSha(process.env, event);
  const exclude = values.exclude ? (rel) => new RegExp(values.exclude).test(rel) : undefined;
  const nameOnly = values['name-only'] ? (rel) => new RegExp(values['name-only']).test(rel) : undefined;
  const wanted = [...pairs(values.part).map(([p, t]) => [p, t, true]), ...pairs(values.always).map(([p, t]) => [p, t, false])];

  let base = null;
  if (!full && wanted.some(([, , dedupe]) => dedupe)) {
    // `--base-sha`: the walkthrough is captured once a day, so what to compare
    // with is the commit last captured, not the merge base or the last push.
    const at = values['base-sha'] || (await baseSha(event, eventName));
    const manifest = at && at !== sha ? await loadManifest(at, values.source) : null;
    base = manifest ? { sha: at, manifest } : null;
    console.log(base ? `base ${at}: manifest-${values.source} found` : `base ${at ?? '(none)'}: no manifest — storing every part`);
  }

  mkdirSync(values.dir, { recursive: true });
  output('sha', sha);
  if (base) output('base-sha', base.sha);
  let any = false;
  for (const [part, target, dedupe] of wanted) {
    const decision = planPart({ part, hash: hashOf(target, { exclude, nameOnly }), full, dedupe, base });
    // Only an ephemeral run stores a partial set; main always stores in full.
    // `complement-<part>` is set only when the base's full set durably exists,
    // so a step that prunes has something the pruned captures resolve from.
    if (decision.status === 'stored' && dedupe && base && values.complement && tierOf(eventName) === 'ephemeral') {
      const complement = complementTarget(part, base);
      if (complement) {
        decision.complementOf = complement;
        output(`complement-${part}`, complement.sha);
      }
    }
    writeFileSync(path.join(values.dir, `${part}.json`), `${JSON.stringify({ ...decision, dedupe }, null, 2)}\n`);
    output(`store-${part}`, String(decision.store));
    output(`status-${part}`, decision.status);
    any ||= decision.store;
    console.log(`${part.padEnd(22)} ${decision.status}${decision.sameAs ? ` → ${decision.sameAs.slice(0, 12)} (${decision.release}/${decision.asset})` : ''}`);
  }
  // `store` = any part stores: the one output a single-part step needs, where
  // `store-<part>` would have to be built from a matrix value.
  output('store', String(any));
}

async function manifest(values) {
  const fragments = walk(values.fragments)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(file, 'utf8')));
  const storage = tierOf(process.env.GITHUB_EVENT_NAME ?? 'local');
  const artifactsOf = async (runId) => {
    const listed = await github(`/actions/runs/${runId}/artifacts?per_page=100`);
    return listed ? new Set(listed.artifacts.map((a) => a.name)) : null;
  };
  const uploaded = values['run-artifacts'] && process.env.GITHUB_RUN_ID ? await artifactsOf(process.env.GITHUB_RUN_ID) : null;
  const testedUploads = values['tested-run'] ? await artifactsOf(values['tested-run']) : null;
  const meta = runMeta();
  const release = storage === 'durable' && publishedRun() ? releaseTag(new Date(meta.commitTime ?? Date.now())) : null;
  const built = buildManifest({
    source: values.source,
    fragments,
    meta,
    mode: values.mode ?? (storage === 'durable' ? 'full' : 'smoke'),
    storage,
    release,
    uploaded,
    tested: testedUploads && { runId: values['tested-run'], uploaded: testedUploads },
  });
  mkdirSync(path.dirname(values.out), { recursive: true });
  writeFileSync(values.out, `${JSON.stringify(built, null, 2)}\n`);
  for (const [part, entry] of Object.entries(built.parts)) {
    console.log(`${part.padEnd(22)} ${entry.status}${entry.sameAs ? ` → ${entry.sameAs.slice(0, 12)}` : ''}${entry.asset && entry.status === 'stored' ? ` (${entry.release}/${entry.asset})` : ''}`);
  }
}

/**
 * The entries of a zip archive, by name. Enough of the format for what
 * Playwright's HTML reporter embeds: stored or deflated entries, sizes from
 * the central directory.
 */
export function unzip(zip) {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('not a zip archive');
  const entries = new Map();
  let at = zip.readUInt32LE(eocd + 16);
  for (let i = 0, count = zip.readUInt16LE(eocd + 10); i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('corrupt zip central directory');
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const body = zip.subarray(start, start + size);
    entries.set(name, method === 8 ? inflateRawSync(body) : Buffer.from(body));
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

/**
 * Which capture each story shows on each level, read from the report's own
 * `index.html` (the reporter embeds its data there as a base64 zip). The
 * capture listing alone cannot see a renamed story, or two stories whose
 * renders swap: the set of captures is the same, what the report says they
 * are is not. Only titles and attachment names — no timings, no status — so it
 * is as stable as the captures are. Null when the report is not there or not
 * in a shape this reads: the listing then stands alone.
 */
export function walkthroughStories(reportDir) {
  try {
    const html = readFileSync(path.join(reportDir, 'index.html'), 'utf8');
    const embedded = /data:application\/zip;base64,([A-Za-z0-9+/=]+)/.exec(html);
    if (!embedded) return null;
    const entries = unzip(Buffer.from(embedded[1], 'base64'));
    const report = JSON.parse(entries.get('report.json').toString('utf8'));
    const stories = {};
    for (const { fileId } of report.files) {
      for (const test of JSON.parse(entries.get(`${fileId}.json`).toString('utf8')).tests) {
        const result = test.results.at(-1);
        const captures = {};
        for (const attachment of result?.attachments ?? []) {
          if (attachment.path?.startsWith('data/')) captures[attachment.name] = attachment.path.slice('data/'.length);
        }
        stories[[...test.path, test.title].join(' › ')] = captures;
      }
    }
    return Object.fromEntries(Object.entries(stories).sort(([a], [b]) => a.localeCompare(b)));
  } catch {
    return null;
  }
}

/**
 * The walkthrough report's captures, by content. Playwright's HTML reporter
 * writes each attachment to `data/<sha1 of its bytes>.<ext>`, so the file
 * names *are* a content-addressed set: a capture that did not change has the
 * same name on the PR and on its base. `stories` says which story and level
 * each capture is; it is part of the identity, never of what a PR prunes.
 */
export function walkthroughIndex(reportDir, runFile = path.join(reportDir, 'run.json')) {
  const data = path.join(reportDir, 'data');
  const captures = walk(data)
    .map((file) => ({ name: path.relative(data, file).split(path.sep).join('/'), bytes: statSync(file).size }))
    .sort((a, b) => a.name.localeCompare(b.name));
  let stats = null;
  if (runFile && existsSync(runFile)) {
    try {
      stats = JSON.parse(readFileSync(runFile, 'utf8')).stats ?? null;
    } catch {
      stats = null;
    }
  }
  return { captures, stories: walkthroughStories(reportDir), totals: { files: captures.length, bytes: captures.reduce((sum, c) => sum + c.bytes, 0) }, stats };
}

/** Which captures a PR must store: the ones its base's index does not already hold. */
export function capturesToKeep(index, baseIndex) {
  const held = new Set((baseIndex?.captures ?? []).map((c) => c.name));
  return index.captures.filter((c) => !held.has(c.name)).map((c) => c.name);
}

function walkthroughIndexCommand(values) {
  const index = walkthroughIndex(values.report, values.run);
  // The hash should say "these captures", not "this run": stats carry timings.
  const data = { captures: index.captures, stories: index.stories, totals: index.totals };
  mkdirSync(path.dirname(values.out), { recursive: true });
  writeFileSync(values.out, `${JSON.stringify({ ...envelope('walkthrough-index', data), stats: index.stats }, null, 2)}\n`);
  console.log(`walkthrough: ${index.totals.files} captures, ${index.totals.bytes} bytes`);
}

async function prune(values) {
  let baseIndex = null;
  if (values['base-index'] && existsSync(values['base-index'])) {
    baseIndex = JSON.parse(readFileSync(values['base-index'], 'utf8')).data ?? null;
  } else if (values['base-sha']) {
    baseIndex = (await loadDurableJson('walkthrough-index', values['base-sha'], 'walkthrough'))?.data ?? null;
  }
  const index = walkthroughIndex(values.report);
  const keep = new Set(capturesToKeep(index, baseIndex));
  rmSync(values.out, { recursive: true, force: true });
  let kept = 0;
  for (const file of walk(values.report)) {
    const rel = path.relative(values.report, file).split(path.sep).join('/');
    if (rel.startsWith('data/') && baseIndex && !keep.has(rel.slice('data/'.length))) continue;
    const to = path.join(values.out, rel);
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(file, to);
    if (rel.startsWith('data/')) kept++;
  }
  console.log(
    baseIndex
      ? `walkthrough: kept ${kept} of ${index.captures.length} captures; the rest are in the base's release asset`
      : `walkthrough: no base index — kept all ${kept} captures`,
  );
}

/** Mark a shard's renders as a complete set, when they are one. */
function renders(values) {
  const complete = completeRun(readJson(values.report), values.image);
  if (complete) writeFileSync(values.out, `${JSON.stringify(complete, null, 2)}\n`);
  console.log(complete ? `renders: complete, ${values.out}` : 'renders: a case failed or none ran, so the set is not marked complete');
}

/**
 * A main commit's stored renders, every shard of them, into `--out`, and what
 * they hold into `--report`. `found=true` only for a complete set drawn in
 * `--image`; anything else leaves nothing behind and the caller renders its own.
 */
async function before(values) {
  const miss = (why) => {
    rmSync(values.out, { recursive: true, force: true });
    output('found', 'false');
    console.log(`before: ${why}, so the merge base has to be rendered`);
  };
  const manifests = new Map();
  const load = async (sha) => {
    if (!manifests.has(sha)) manifests.set(sha, await loadManifest(sha, 'ci'));
    return manifests.get(sha);
  };
  const work = mkdtempSync(path.join(os.tmpdir(), 'evidence-before-'));
  const archives = new Map();
  const runs = [];
  rmSync(values.out, { recursive: true, force: true });
  mkdirSync(values.out, { recursive: true });
  for (const part of Object.keys(KNOWN_PARTS.ci).filter((name) => name.startsWith('snapshots-'))) {
    const found = await resolve(part, values['base-sha'], load);
    if (!found?.release || !found.asset || !found.member) return miss(`${values['base-sha']} has no stored ${part}`);
    if (!archives.has(found.asset)) {
      const bytes = await fetchAsset(found.release, found.asset);
      if (!bytes) return miss(`${found.asset} could not be fetched`);
      archives.set(found.asset, path.join(work, found.asset));
      writeFileSync(archives.get(found.asset), bytes);
    }
    run('tar', ['-xzf', archives.get(found.asset), '-C', work, found.member]);
    const from = path.join(work, found.member);
    runs.push(readJson(path.join(from, 'run.json')));
    for (const file of walk(from).filter((name) => name.endsWith('.png'))) {
      const to = path.join(values.out, path.relative(from, file));
      mkdirSync(path.dirname(to), { recursive: true });
      copyFileSync(file, to);
    }
  }
  const report = mergeRuns(runs, values.image);
  if (!report) return miss('the stored set is incomplete or from another image');
  writeFileSync(values.report, `${JSON.stringify(report)}\n`);
  output('found', 'true');
  console.log(`before: ${walk(values.out).length} renders of ${values['base-sha']} from main's own run`);
}

const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options });

/**
 * Publish one main run's stored parts as release assets.
 *
 * Reads the run's manifest(s), downloads only the parts they say were stored,
 * packs them, makes sure the day's prerelease exists (never "Latest"), checks
 * the asset count against the limit — loudly, the one failure here that
 * exits non-zero — and uploads with `--clobber`, manifest last, so a manifest
 * on a release always means its parts are there.
 */
async function publish(values) {
  const repo = process.env.GITHUB_REPOSITORY;
  const work = mkdtempSync(path.join(os.tmpdir(), 'evidence-publish-'));
  const gh = (args) => run('gh', [...args, '--repo', repo]);
  const download = (name, dir, runId = values['run-id']) => {
    try {
      gh(['run', 'download', runId, '-n', name, '-D', dir]);
      return true;
    } catch {
      return false;
    }
  };

  const manifests = [];
  for (const source of Object.keys(KNOWN_PARTS)) {
    const dir = path.join(work, `manifest-${source}`);
    if (download(artifactName(`manifest-${source}`, values.sha), dir)) {
      manifests.push(JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8')));
    }
  }
  if (!manifests.length) {
    console.log('publish: this run uploaded no evidence manifest — nothing to publish.');
    return;
  }

  for (const manifest of manifests) {
    const release = manifest.release ?? releaseTag(new Date(values.timestamp ?? Date.now()));
    const planned = publishPlan(manifest);
    const files = [];
    // A part the manifest calls stored that cannot be fetched is published as
    // `missing`, so the manifest never names an asset that is not there.
    const fetchedLess = [];
    const missing = (part) => {
      fetchedLess.push(part);
      Object.assign(manifest.parts[part], { status: 'missing', release: undefined, asset: undefined, member: undefined });
    };
    for (const { part, asset } of planned.json) {
      const dir = path.join(work, 'parts', part);
      const found = download(artifactName(part, values.sha), dir) ? walk(dir).filter((f) => f.endsWith('.json') && path.basename(f) !== 'run.json') : [];
      if (found.length !== 1) {
        missing(part);
        continue;
      }
      copyFileSync(found[0], path.join(work, asset));
      files.push(path.join(work, asset));
    }
    for (const { asset, members } of planned.tarballs) {
      const stage = path.join(work, 'stage', asset);
      for (const part of members) {
        if (!download(artifactName(part, values.sha), path.join(stage, part), manifest.parts[part].runId)) missing(part);
      }
      if (!walk(stage).length) continue;
      // Members named, not `.`: the archive holds `snapshots-1/…`, exactly the
      // `member` the manifest records, rather than `./snapshots-1/…`.
      run('tar', ['-czf', path.join(work, asset), '-C', stage, ...readdirSync(stage).sort()]);
      files.push(path.join(work, asset));
    }
    const manifestFile = path.join(work, planned.manifest);
    writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);

    ensureRelease(gh, release, values.sha);
    // Counted through the paginated assets endpoint, so nothing near the limit is truncated.
    const id = run('gh', ['api', `repos/${repo}/releases/tags/${release}`, '--jq', '.id']).trim();
    const existing = new Set(run('gh', ['api', '--paginate', `repos/${repo}/releases/${id}/assets?per_page=100`, '--jq', '.[].name']).split('\n').filter(Boolean));
    // A retry that fetched less than an earlier publish of this sha must not
    // replace it: other commits' `sameAs` may point into what it would drop.
    if (existing.has(planned.manifest)) {
      const published = await fetchAsset(release, planned.manifest);
      let previous = null;
      try {
        previous = published ? JSON.parse(published.toString('utf8')) : null;
      } catch {
        previous = null;
      }
      // An earlier manifest that is listed but cannot be read may store what
      // this run lost; when this run lost anything, keep it rather than guess.
      const lost = previous ? partsLost(previous, manifest) : fetchedLess;
      if (lost.length) {
        console.log(`::warning::publish: ${release} already holds ${planned.manifest} storing ${lost.join(', ')}, which this run could not fetch — left as it is.`);
        continue;
      }
    }
    const adding = [...files, manifestFile].map((f) => path.basename(f)).filter((name) => !existing.has(name)).length;
    if (existing.size + adding > RELEASE_ASSET_LIMIT) {
      console.log(
        `::error::${release} holds ${existing.size} assets; ${adding} more would cross GitHub's ${RELEASE_ASSET_LIMIT}-asset limit. ` +
          'Put more parts in one asset: see durableLocation() and docs/operations.md.',
      );
      process.exitCode = 1;
      return;
    }
    if (files.length) gh(['release', 'upload', release, ...files, '--clobber']);
    gh(['release', 'upload', release, manifestFile, '--clobber']);
    console.log(`publish: ${release} ← ${[...files, manifestFile].map((f) => path.basename(f)).join(', ')} (${existing.size + adding} assets)`);
  }
}

/**
 * The parts an already published manifest stores that a new one for the same
 * commit does not — what replacing it would lose. An unreadable published
 * manifest loses nothing worth keeping.
 */
export function partsLost(published, next) {
  if (!published?.parts) return [];
  return Object.entries(published.parts)
    .filter(([part, entry]) => entry.status === 'stored' && entry.asset && next.parts?.[part]?.status !== 'stored')
    .map(([part]) => part)
    .sort();
}

/** Create the day's prerelease if it is missing; two archive runs may race to do it. */
function ensureRelease(gh, release, sha) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      gh(['release', 'view', release, '--json', 'tagName']);
      return;
    } catch {
      try {
        gh([
          'release', 'create', release, '--prerelease', '--latest=false', '--target', sha,
          '--title', `Evidence ${release.replace(/^evidence-/, '')}`,
          '--notes', 'CI evidence for every main commit this day (UTC): `<sha>-<part>.json|.tar.gz` and `<sha>-manifest-<source>.json`. Data for comparison (Diffra), not a release of the package. See packages/design-system/docs/operations.md.',
        ]);
        return;
      } catch {
        /* lost the race to another run, or a transient error: look again */
      }
    }
  }
}

/** `owner/name` from a GitHub remote URL (ssh, scp-like or https), or null. */
export function repoFromRemote(url) {
  return /github\.com[:/]+([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(url?.trim() ?? '')?.[1] ?? null;
}

function originRepo() {
  try {
    return repoFromRemote(execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return null;
  }
}

/**
 * `--manifest <file>` starts from a manifest on disk — a PR's, downloaded from
 * its run, since only main commits are published. Every hop after the first is
 * a main commit, read from its release. Outside Actions the repository comes
 * from `--repo`, else the checkout's `origin`.
 */
async function resolveCommand(values) {
  if (values.repo) process.env.GITHUB_REPOSITORY = values.repo;
  else process.env.GITHUB_REPOSITORY ||= originRepo() ?? '';
  const first = values.manifest ? JSON.parse(readFileSync(values.manifest, 'utf8')) : null;
  const start = values.sha ?? first?.meta?.sha;
  const found = await resolve(values.part, start, (sha) => (first && sha === start ? first : loadManifest(sha, values.source)));
  console.log(found ? `${found.sha} ${found.release ?? '(ephemeral)'} ${found.asset ?? found.artifact}${found.member ? ` ${found.member}` : ''}` : 'not found');
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { values } = parseArgs({
    args: rest,
    options: {
      source: { type: 'string', default: 'ci' },
      dir: { type: 'string' },
      part: { type: 'string', multiple: true },
      always: { type: 'string', multiple: true },
      exclude: { type: 'string' },
      'name-only': { type: 'string' },
      repo: { type: 'string' },
      full: { type: 'boolean', default: false },
      complement: { type: 'boolean', default: false },
      manifest: { type: 'string' },
      fragments: { type: 'string' },
      mode: { type: 'string' },
      out: { type: 'string' },
      report: { type: 'string' },
      run: { type: 'string' },
      image: { type: 'string' },
      'base-index': { type: 'string' },
      'base-sha': { type: 'string' },
      sha: { type: 'string' },
      'run-id': { type: 'string' },
      timestamp: { type: 'string' },
      'run-artifacts': { type: 'boolean', default: false },
      'tested-run': { type: 'string' },
    },
  });
  const commands = { plan, manifest, 'walkthrough-index': walkthroughIndexCommand, prune, renders, before, publish, resolve: resolveCommand };
  if (!commands[command]) {
    console.error(`usage: evidence.mjs <${Object.keys(commands).join('|')}> …`);
    process.exit(2);
  }
  try {
    await commands[command](values);
  } catch (error) {
    // Not a gate: say what went wrong, and let the build stand on its own merits.
    console.log(`::warning::evidence ${command}: ${error.message}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
