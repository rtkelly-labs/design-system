#!/usr/bin/env node
/**
 * Evidence: every kind of output CI produces, kept per commit, named so a
 * comparison tool (Diffra) can list it and pull the history back.
 *
 * Nothing here is a gate. Every subcommand exits 0 on a missing input or a
 * failed lookup, and every workflow step that runs it is `continue-on-error`:
 * evidence that can turn a build red is evidence that gets deleted. Sizes in
 * particular are data, never a ceiling (#510).
 *
 * The contract, in docs/evidence-pipeline.md § Evidence per commit:
 *
 *   - **A part** is one kind of evidence (`bytes`, `import-graph`,
 *     `api`, `walkthrough`, …). Its artifact is
 *     `evidence-<part>-<sha>`, where `<sha>` is the PR head on a pull request
 *     and `github.sha` otherwise, kept 90 days.
 *   - **A JSON part** is `{ schema, part, meta, contentHash, data }`. `meta` is
 *     the run (sha, ref, event, run id, time) and changes every run;
 *     `contentHash` is sha256 over canonical `data` only, so two runs that
 *     measured the same thing hash the same.
 *   - **Main stores every part in full.** It is the history spine.
 *   - **A pull request or merge-queue run stores a part only when its hash
 *     differs from the merge base's.** An unchanged part is recorded in the
 *     run's manifest as `sameAs: <sha>` with the artifact to fetch instead. The
 *     target is always resolved to a commit that stored the part, so a reader
 *     follows at most one hop — `resolve` below still walks a chain, in case.
 *   - **A manifest** per workflow run lists every part that run knows about:
 *     stored, same-as, or absent, with its hash and artifact name.
 *
 *   node scripts/evidence.mjs plan --source ci --dir <fragments>
 *        --part bytes=evidence/bytes.json --part api=evidence/api/surface
 *        [--always telemetry-unit=telemetry/] [--reuse walkthrough=<sha>] [--complement]
 *     Hash each part, look up the merge base's manifest on the `evidence/data`
 *     branch, decide store or same-as, write `store-<part>=true|false` to
 *     $GITHUB_OUTPUT and one fragment per part into <fragments>.
 *   node scripts/evidence.mjs manifest --source ci --fragments <dir> --out <file>
 *        [--mode smoke|full] [--run-artifacts]
 *     Union the fragments into the run's manifest. `--mode` is the test
 *     matrix the run used; `storage` (full or dedupe) follows the event.
 *     `--run-artifacts` checks the plan against what the run really uploaded.
 *   node scripts/evidence.mjs walkthrough-index --report <dir> [--run <json>] --out <file>
 *     The walkthrough's capture listing, as a JSON part.
 *   node scripts/evidence.mjs prune --report <dir> --base-index <file> --out <dir>
 *     Copy a walkthrough report without the captures the base already holds.
 *   node scripts/evidence.mjs store --dir <parts> --sha <sha> [--source ci --run-id N]
 *     Commit `<dir>/<part>/*.json` to `evidence/data` at `<sha>/<part>.json`,
 *     retrying on a non-fast-forward. Main only; needs `contents: write`.
 *   node scripts/evidence.mjs resolve --part <part> (--sha <main sha> | --manifest <file>) [--source ci]
 *     Follow `sameAs` to the commit whose artifact holds the part. A PR's
 *     manifest is not on the data branch: download it and pass `--manifest`.
 *
 * Node built-ins only: the manifest and archive jobs run it without an install.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  appendFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

/** Bumped when a part's or the manifest's shape changes incompatibly. */
export const SCHEMA = 1;
/** Artifact retention for every evidence part. The data branch is the record past it. */
export const RETENTION_DAYS = 90;
/** The orphan branch the small JSON parts of every main commit are committed to. */
export const DATA_BRANCH = 'evidence/data';

/**
 * The parts each workflow can produce, so a manifest also says what is
 * *absent* and why — a missing artifact is otherwise indistinguishable from
 * one nobody ever made. `dedupe: false` marks a part whose content carries
 * timings or a timestamp and so never hashes equal; it is always uploaded.
 */
export const KNOWN_PARTS = {
  ci: {
    bytes: { dedupe: true, job: 'package', what: 'raw/gzip/brotli bytes: shipped CSS, every dist/ file, each consumer import case, each runtime dependency' },
    'import-graph': { dedupe: true, job: 'package', what: 'what each consumer import case reaches (check:import-graph --list, as JSON)' },
    api: { dedupe: true, job: 'package', what: 'the type surface: every dist/ declaration file and the check:api report; on a PR, its diff against the merge base (diff.json, diff.md)' },
    'snapshots-1': { dedupe: true, job: 'visual', what: 'tests/__snapshots__ after the visual suite, shard 1' },
    'snapshots-2': { dedupe: true, job: 'visual', what: 'tests/__snapshots__ after the visual suite, shard 2' },
    'snapshots-3': { dedupe: true, job: 'visual', what: 'tests/__snapshots__ after the visual suite, shard 3' },
    'telemetry-unit': { dedupe: false, job: 'unit', what: 'Vitest JSON report and per-test timings' },
    'telemetry-visual-1': { dedupe: false, job: 'visual', what: 'visual, a11y and edges Playwright JSON reports and timings, shard 1' },
    'telemetry-visual-2': { dedupe: false, job: 'visual', what: 'visual, a11y and edges Playwright JSON reports and timings, shard 2' },
    'telemetry-visual-3': { dedupe: false, job: 'visual', what: 'visual, a11y and edges Playwright JSON reports and timings, shard 3' },
    'playwright-report-1': { dedupe: false, job: 'visual', what: 'Playwright HTML report, shard 1 — only when the shard failed' },
    'playwright-report-2': { dedupe: false, job: 'visual', what: 'Playwright HTML report, shard 2 — only when the shard failed' },
    'playwright-report-3': { dedupe: false, job: 'visual', what: 'Playwright HTML report, shard 3 — only when the shard failed' },
  },
  reports: {
    reports: { dedupe: true, job: 'build', what: 'Design Manifesto and Component Compendium, HTML and PDF; hashed on the HTML (the PDF carries a CreationDate)' },
  },
  walkthrough: {
    walkthrough: { dedupe: true, job: 'walkthrough', what: 'every story on every level, Playwright HTML report; a PR stores only captures its base lacks' },
    'walkthrough-index': { dedupe: false, job: 'walkthrough', what: 'the walkthrough capture listing (content digests) and run JSON summary' },
  },
};

/**
 * Evidence other workflows produce for the same commit, named here so a
 * manifest reader knows where else to look. `pr-evidence.yml` is owned by
 * #495 and writes no manifest of its own.
 */
export const ELSEWHERE = {
  visual: { workflow: 'pr-evidence.yml', artifact: 'evidence-visual-<sha>', what: 'before/after captures for what a PR changes, and both runs\' JSON' },
  'manifest-reports': { workflow: 'reports.yml', artifact: 'evidence-manifest-reports-<sha>' },
  'manifest-walkthrough': { workflow: 'storybook-walkthrough.yml', artifact: 'evidence-manifest-walkthrough-<sha>' },
  'manifest-ci': { workflow: 'ci.yml', artifact: 'evidence-manifest-ci-<sha>' },
};

/** `evidence-<part>-<sha>`: the one naming rule every upload follows. */
export const artifactName = (part, sha) => `evidence-${part}-${sha}`;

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
 * paths relative and sorted, so a rename or an edit moves it and a fresh
 * checkout of the same files does not. `exclude` drops files that carry a
 * timestamp (a PDF's CreationDate) from the identity.
 */
export function hashDirectory(dir, { exclude = () => false } = {}) {
  const files = walk(dir)
    .map((full) => path.relative(dir, full).split(path.sep).join('/'))
    .filter((rel) => !exclude(rel))
    .map((rel) => ({ path: rel, sha256: sha256(readFileSync(path.join(dir, rel))) }));
  const listing = files.map((f) => `${f.path}\t${f.sha256}`).join('\n');
  return { hash: `sha256:${sha256(listing)}`, files };
}

/**
 * What a part's content hash is, by what is on disk:
 * a JSON part carries its own; a directory or any other file is hashed here.
 */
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
 * Store, or point at the base. The rule, and the whole of the dedupe:
 *
 *   - `full` (main, a tag, a dispatch) or a part marked never-dedupe: store.
 *   - No hash (the part was not produced): absent.
 *   - The base's manifest records the same hash, and the artifact it points at
 *     is still there: same-as, pointing where the base points. The base entry
 *     is itself either stored (point at the base) or same-as (point at its
 *     target), so the pointer written is always one hop from a stored part.
 *   - Anything else — no base, no entry, a different hash, an expired
 *     artifact — store. Dedupe fails open.
 */
export function planPart({ part, hash, full, dedupe = true, base = null, artifactAlive = () => true }) {
  if (!hash) return { part, status: 'absent', store: false };
  if (full || !dedupe) return { part, status: 'stored', store: true, contentHash: hash };
  const entry = base?.manifest?.parts?.[part];
  if (entry && entry.contentHash === hash && (entry.status === 'stored' || entry.status === 'same-as')) {
    const target =
      entry.status === 'stored'
        ? { sha: base.sha, artifact: entry.artifact }
        : { sha: entry.sameAs, artifact: entry.artifact };
    if (target.sha && target.artifact && artifactAlive(target.artifact)) {
      return { part, status: 'same-as', store: false, contentHash: hash, sameAs: target.sha, artifact: target.artifact };
    }
  }
  return { part, status: 'stored', store: true, contentHash: hash };
}

/** One run's manifest, from the per-part fragments its jobs wrote. */
export function buildManifest({ source, fragments, meta, mode, storage = 'full', uploaded = null }) {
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
    if (fragment.status === 'stored') entry.artifact = artifactName(fragment.part, meta.sha);
    if (fragment.status === 'same-as') {
      entry.sameAs = fragment.sameAs;
      entry.artifact = fragment.artifact;
    }
    if (fragment.complementOf) entry.complementOf = fragment.complementOf;
    parts[fragment.part] = entry;
  }
  // What the run actually uploaded, when the API could say. A part with no
  // fragment that is there (telemetry, a failure report) is stored; a part
  // planned as stored that is not there failed to upload, and says so.
  if (uploaded) {
    for (const [name, entry] of Object.entries(parts)) {
      const artifact = artifactName(name, meta.sha);
      if (entry.status === 'absent' && uploaded.has(artifact)) Object.assign(entry, { status: 'stored', artifact });
      else if (entry.status === 'stored' && !uploaded.has(artifact)) entry.status = 'missing';
    }
  }
  return {
    schema: SCHEMA,
    kind: 'evidence-manifest',
    source,
    mode,
    storage,
    meta,
    retentionDays: RETENTION_DAYS,
    dataBranch: DATA_BRANCH,
    parts,
    elsewhere: Object.fromEntries(
      Object.entries(ELSEWHERE)
        .filter(([name]) => name !== `manifest-${source}`)
        .map(([name, value]) => [name, { ...value, artifact: value.artifact.replace('<sha>', meta.sha) }]),
    ),
  };
}

/**
 * Follow `sameAs` from `sha` to the commit whose artifact holds `part`.
 * `load(sha)` returns that commit's manifest or null. Writers keep chains at
 * one hop; this tolerates longer ones and refuses a cycle.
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
    if (entry.status === 'stored') return { sha: current, artifact: entry.artifact ?? artifactName(part, current) };
    if (entry.status !== 'same-as') return null;
    current = entry.sameAs;
  }
  throw new Error(`sameAs chain for ${part} longer than ${limit}`);
}

/** Is this a run whose parts are all stored in full? Main, tags, dispatches: yes. */
export const isFullRun = (eventName) => !['pull_request', 'pull_request_target', 'merge_group'].includes(eventName);

/* ------------------------------------------------------------------ *
 * GitHub lookups. Every one fails open: null, and the part is stored.
 * ------------------------------------------------------------------ */

async function github(pathname, { raw = false } = {}) {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  if (!token || !process.env.GITHUB_REPOSITORY) return null;
  try {
    const response = await fetch(`${api}/repos/${process.env.GITHUB_REPOSITORY}${pathname}`, {
      headers: {
        authorization: `Bearer ${token}`,
        accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
      },
    });
    if (!response.ok) return null;
    return raw ? await response.text() : await response.json();
  } catch {
    return null;
  }
}

/** The commit a PR or queue entry is compared with: its merge base with the target branch. */
async function baseSha(event, eventName) {
  if (eventName === 'merge_group') return event?.merge_group?.base_sha ?? null;
  const pr = event?.pull_request;
  if (!pr) return null;
  const compare = await github(`/compare/${pr.base.sha}...${pr.head.sha}`);
  return compare?.merge_base_commit?.sha ?? pr.base.sha;
}

/** The merge base of this run's PR or queue entry, or null on a full run or when unknown. */
export async function baseFor(env = process.env) {
  const eventName = env.GITHUB_EVENT_NAME ?? 'local';
  if (isFullRun(eventName)) return null;
  return baseSha(readEvent(env), eventName);
}

/** A repository file's text at a commit, or null. */
export async function fetchFileAt(file, sha) {
  return github(`/contents/${file.split('/').map(encodeURIComponent).join('/')}?ref=${sha}`, { raw: true });
}

async function loadManifest(sha, source) {
  const text = await github(`/contents/${sha}/manifest-${source}.json?ref=${encodeURIComponent(DATA_BRANCH)}`, { raw: true });
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed.kind === 'evidence-manifest' ? parsed : parsed.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Is each artifact still downloadable? `undefined` when the API would not say
 * (a token without `actions: read`), so the caller can fall back on age.
 */
async function artifactAliveCheck(names) {
  const alive = new Map();
  for (const name of names) {
    const found = await github(`/actions/artifacts?name=${encodeURIComponent(name)}&per_page=5`);
    alive.set(name, found ? found.artifacts.some((a) => !a.expired) : undefined);
  }
  return (name) => alive.get(name);
}

/**
 * Without the artifacts API, judge by the base manifest's age: an artifact
 * made inside the retention window, with a few days' margin, still exists.
 */
export function withinRetention(generatedAt, now = new Date(), margin = 5) {
  const made = Date.parse(generatedAt ?? '');
  if (Number.isNaN(made)) return false;
  return now.getTime() - made < (RETENTION_DAYS - margin) * 24 * 60 * 60 * 1000;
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
  const full = values.full || isFullRun(eventName);
  const sha = evidenceSha(process.env, event);
  const exclude = values.exclude ? (rel) => new RegExp(values.exclude).test(rel) : undefined;
  const wanted = [...pairs(values.part).map(([p, t]) => [p, t, true]), ...pairs(values.always).map(([p, t]) => [p, t, false])];

  let base = null;
  let alive = () => true;
  if (!full && wanted.some(([, , dedupe]) => dedupe)) {
    const at = await baseSha(event, eventName);
    const manifest = at ? await loadManifest(at, values.source) : null;
    base = manifest ? { sha: at, manifest } : null;
    if (base) {
      const candidates = Object.values(base.manifest.parts ?? {})
        .map((entry) => entry.artifact)
        .filter(Boolean);
      const known = await artifactAliveCheck([...new Set(candidates)]);
      const recent = withinRetention(base.manifest.meta?.generatedAt);
      alive = (name) => known(name) ?? recent;
    }
    console.log(base ? `base ${at}: manifest-${values.source} found` : `base ${at ?? '(none)'}: no manifest — storing every part`);
  }

  // `--reuse part=<sha>`: this run restored, rather than produced, what <sha>
  // already stored (the walkthrough on a cache hit). Same-as that commit while
  // its artifact lives; stored otherwise, so the history never points at nothing.
  const reused = new Map(pairs(values.reuse));
  if (reused.size) {
    const reuseAlive = await artifactAliveCheck([...reused].map(([part, from]) => artifactName(part, from)));
    const previous = alive;
    // A reused report came from a cache, which GitHub evicts after 7 idle
    // days: well inside retention, so an unanswered lookup counts as alive.
    alive = (name) => reuseAlive(name) ?? previous(name);
  }

  mkdirSync(values.dir, { recursive: true });
  output('sha', sha);
  let any = false;
  if (base) output('base-sha', base.sha);
  for (const [part, target, dedupe] of wanted) {
    const hash = hashOf(target, { exclude });
    const from = reused.get(part);
    const decision =
      from && from !== sha && hash && alive(artifactName(part, from))
        ? { part, status: 'same-as', store: false, contentHash: hash, sameAs: from, artifact: artifactName(part, from) }
        : planPart({ part, hash, full, dedupe, base, artifactAlive: alive });
    if (decision.status === 'stored' && dedupe && base && !full && values['complement']) {
      const target = complementTarget(part, base);
      if (target) decision.complementOf = target;
    }
    writeFileSync(path.join(values.dir, `${part}.json`), `${JSON.stringify({ ...decision, dedupe }, null, 2)}\n`);
    output(`store-${part}`, String(decision.store));
    output(`status-${part}`, decision.status);
    any ||= decision.store;
    console.log(
      `${part.padEnd(22)} ${decision.status}${decision.sameAs ? ` → ${decision.sameAs.slice(0, 12)} (${decision.artifact})` : ''}`,
    );
  }
  // `store` = any part stores: the one output a single-part step needs, where
  // `store-<part>` would have to be built from a matrix value.
  output('store', String(any));
}

async function manifest(values) {
  const fragments = walk(values.fragments)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(file, 'utf8')));
  const eventName = process.env.GITHUB_EVENT_NAME ?? 'local';
  const storage = isFullRun(eventName) ? 'full' : 'dedupe';
  let uploaded = null;
  if (values['run-artifacts'] && process.env.GITHUB_RUN_ID) {
    const listed = await github(`/actions/runs/${process.env.GITHUB_RUN_ID}/artifacts?per_page=100`);
    if (listed) uploaded = new Set(listed.artifacts.map((a) => a.name));
  }
  const built = buildManifest({
    source: values.source,
    fragments,
    meta: runMeta(),
    mode: values.mode ?? (storage === 'full' ? 'full' : 'smoke'),
    storage,
    uploaded,
  });
  mkdirSync(path.dirname(values.out), { recursive: true });
  writeFileSync(values.out, `${JSON.stringify(built, null, 2)}\n`);
  for (const [part, entry] of Object.entries(built.parts)) {
    console.log(`${part.padEnd(22)} ${entry.status}${entry.sameAs ? ` → ${entry.sameAs.slice(0, 12)}` : ''}`);
  }
}

/**
 * The walkthrough report's captures, by content. Playwright's HTML reporter
 * writes each attachment to `data/<sha1 of its bytes>.<ext>`, so the file
 * names *are* a content-addressed set: a capture that did not change has the
 * same name on the PR and on its base.
 */
export function walkthroughIndex(reportDir, runFile = path.join(reportDir, 'run.json')) {
  const data = path.join(reportDir, 'data');
  const captures = walk(data)
    .map((file) => ({ name: path.relative(data, file).split(path.sep).join('/'), bytes: statSync(file).size }))
    .sort((a, b) => a.name.localeCompare(b.name));
  let tests = null;
  const run = runFile;
  if (run && existsSync(run)) {
    try {
      const report = JSON.parse(readFileSync(run, 'utf8'));
      tests = report.stats ?? null;
    } catch {
      tests = null;
    }
  }
  return {
    captures,
    totals: { files: captures.length, bytes: captures.reduce((sum, c) => sum + c.bytes, 0) },
    stats: tests,
  };
}

/** Which captures a PR must store: the ones its base's index does not already hold. */
export function capturesToKeep(index, baseIndex) {
  const held = new Set((baseIndex?.captures ?? []).map((c) => c.name));
  return index.captures.filter((c) => !held.has(c.name)).map((c) => c.name);
}

function walkthroughIndexCommand(values) {
  const index = walkthroughIndex(values.report, values.run);
  // The hash should say "these captures", not "this run": stats carry timings.
  const data = { captures: index.captures, totals: index.totals };
  mkdirSync(path.dirname(values.out), { recursive: true });
  writeFileSync(values.out, `${JSON.stringify({ ...envelope('walkthrough-index', data), stats: index.stats }, null, 2)}\n`);
  console.log(`walkthrough: ${index.totals.files} captures, ${index.totals.bytes} bytes`);
}

async function prune(values) {
  let baseIndex = null;
  if (values['base-index'] && existsSync(values['base-index'])) {
    baseIndex = JSON.parse(readFileSync(values['base-index'], 'utf8')).data ?? null;
  } else if (values['base-sha']) {
    const text = await github(`/contents/${values['base-sha']}/walkthrough-index.json?ref=${encodeURIComponent(DATA_BRANCH)}`, { raw: true });
    try {
      baseIndex = text ? JSON.parse(text).data : null;
    } catch {
      baseIndex = null;
    }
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
      ? `walkthrough: kept ${kept} of ${index.captures.length} captures; the rest are in the base's artifact`
      : `walkthrough: no base index — kept all ${kept} captures`,
  );
}

/**
 * Where one downloaded part goes on the data branch: `<sha>/<part>.json`, or
 * `<sha>/<part>.d.ts` for a raw declaration report. A part directory must hold
 * exactly one such file; anything else is skipped rather than guessed at. A
 * trailing `-<40 hex>` on the directory name (an artifact name) is dropped.
 */
export function dataBranchPath(sha, partDir, files) {
  const found = files.filter((f) => f.endsWith('.json') || f.endsWith('.d.ts'));
  if (found.length !== 1) return null;
  const ext = found[0].endsWith('.d.ts') ? '.d.ts' : '.json';
  return { from: found[0], to: `${sha}/${partDir.replace(/-[0-9a-f]{40}$/, '')}${ext}` };
}

/**
 * What a partially stored part (the walkthrough's PR captures) is completed
 * by: the commit whose artifact holds the base's full set. When the base
 * itself only pointed elsewhere (main reused a render set), that is its
 * target, not the base — the base has no artifact of its own.
 */
export function complementTarget(part, base) {
  const entry = base?.manifest?.parts?.[part];
  if (!entry) return null;
  if (entry.status === 'same-as' && entry.sameAs) return { sha: entry.sameAs, artifact: entry.artifact ?? artifactName(part, entry.sameAs) };
  if (entry.status === 'stored') return { sha: base.sha, artifact: entry.artifact ?? artifactName(part, base.sha) };
  return null;
}

const git = (cwd, args, options = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options });

/**
 * Commit the parts to the data branch. Each attempt starts from a fresh fetch
 * and re-applies the files, so a push that lost a race is simply re-done on
 * top of the winner: every writer touches only its own `<sha>/<part>.json`
 * paths, so there is never a conflict to resolve, only an ordering.
 */
async function store(values) {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) {
    console.log('store: no token or repository — nothing committed.');
    return;
  }
  const files = [];
  for (const part of existsSync(values.dir) ? readdirSync(values.dir) : []) {
    const to = dataBranchPath(values.sha, part, walk(path.join(values.dir, part)));
    if (to) files.push(to);
  }
  if (!files.length) {
    console.log('store: no parts to commit.');
    return;
  }
  const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  const auth = Buffer.from(`x-access-token:${token}`).toString('base64');
  const work = mkdtempSync(path.join(os.tmpdir(), 'evidence-data-'));
  git(work, ['init', '--quiet']);
  git(work, ['remote', 'add', 'origin', `${server}/${repo}.git`]);
  git(work, ['config', `http.${server}/.extraheader`, `AUTHORIZATION: basic ${auth}`]);
  git(work, ['config', 'user.name', 'github-actions[bot]']);
  git(work, ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);

  for (let attempt = 1; attempt <= 6; attempt++) {
    let exists = true;
    try {
      git(work, ['fetch', '--quiet', '--depth', '1', 'origin', DATA_BRANCH]);
      git(work, ['checkout', '--quiet', '-B', 'data', 'FETCH_HEAD']);
    } catch {
      exists = false;
      git(work, ['checkout', '--quiet', '--orphan', `data-${attempt}`]);
      git(work, ['rm', '-rf', '--quiet', '--ignore-unmatch', '.']);
    }
    for (const { from, to } of files) {
      mkdirSync(path.dirname(path.join(work, to)), { recursive: true });
      copyFileSync(from, path.join(work, to));
    }
    git(work, ['add', '--all']);
    if (!git(work, ['status', '--porcelain']).trim()) {
      console.log('store: already recorded, nothing to commit.');
      return;
    }
    const label = [values.source, values['run-id'] && `run ${values['run-id']}`].filter(Boolean).join(', ');
    git(work, ['commit', '--quiet', '-m', `evidence: ${values.sha}${label ? ` (${label})` : ''}`]);
    try {
      git(work, ['push', '--quiet', 'origin', `HEAD:refs/heads/${DATA_BRANCH}`]);
      console.log(`store: ${files.map((f) => f.to).join(', ')} → ${DATA_BRANCH}${exists ? '' : ' (branch created)'}`);
      return;
    } catch (error) {
      const wait = 2 ** attempt * 500 + Math.floor(Math.random() * 1000);
      console.log(`store: push rejected (attempt ${attempt}), retrying in ${wait}ms — ${String(error.stderr ?? error.message).trim().split('\n')[0]}`);
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  console.log('::warning::store: could not push to the evidence data branch after 6 attempts.');
}

/**
 * `--manifest <file>` starts from a manifest on disk — a PR's, downloaded from
 * its run, since only main commits are on the data branch. Every hop after the
 * first is a main commit, read from `evidence/data`.
 */
async function resolveCommand(values) {
  const first = values.manifest ? JSON.parse(readFileSync(values.manifest, 'utf8')) : null;
  const start = values.sha ?? first?.meta?.sha;
  const found = await resolve(values.part, start, (sha) =>
    first && sha === start ? first : loadManifest(sha, values.source),
  );
  console.log(found ? `${found.sha} ${found.artifact}` : 'not found');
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
      reuse: { type: 'string', multiple: true },
      exclude: { type: 'string' },
      full: { type: 'boolean', default: false },
      complement: { type: 'boolean', default: false },
      manifest: { type: 'string' },
      fragments: { type: 'string' },
      mode: { type: 'string' },
      out: { type: 'string' },
      report: { type: 'string' },
      run: { type: 'string' },
      'base-index': { type: 'string' },
      'base-sha': { type: 'string' },
      sha: { type: 'string' },
      'run-id': { type: 'string' },
      'run-artifacts': { type: 'boolean', default: false },
    },
  });
  const commands = {
    plan,
    manifest,
    'walkthrough-index': walkthroughIndexCommand,
    prune,
    store,
    resolve: resolveCommand,
  };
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
