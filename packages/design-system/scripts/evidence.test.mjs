import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';

import { afterEach, describe, expect, it } from 'vitest';

import {
  KNOWN_PARTS,
  RELEASE_ASSET_LIMIT,
  SCHEMA,
  artifactName,
  assetGroup,
  buildManifest,
  canonical,
  capturesToKeep,
  complementTarget,
  contentHash,
  durableLocation,
  envelope,
  hashDirectory,
  hashOf,
  partsLost,
  planPart,
  publishPlan,
  releaseTag,
  releaseTagsFor,
  repoFromRemote,
  resolve,
  tarMember,
  completeRun,
  mergeRuns,
  storesEverything,
  publishedRun,
  tierOf,
  weeklyReleaseTag,
  walkthroughIndex,
  walkthroughStories,
  writePartSafely,
} from './evidence.mjs';
import { REPO_ROOT } from './repo-root.mjs';

const SHA = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const OLDER = 'c'.repeat(40);
const RELEASE = 'evidence-2027-01-02';

// Scratch directories live under the repository's gitignored `temp/`, never the OS temp dir.
const scratch = [];
afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function tempDir(prefix) {
  const temp = path.join(REPO_ROOT, 'temp');
  mkdirSync(temp, { recursive: true });
  const dir = mkdtempSync(path.join(temp, prefix));
  scratch.push(dir);
  return dir;
}

describe('content hashing', () => {
  it('ignores key order, so equal data hashes equal', () => {
    expect(canonical({ b: 1, a: { d: [2, { y: 1, x: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[2,{"x":2,"y":1}]},"b":1}');
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
  });

  it('hashes the data, never the envelope — two runs that measured the same thing agree', () => {
    const data = { css: [{ path: 'dist/theme.css', raw: 10, gzip: 5 }] };
    const first = envelope('bytes', data, { GITHUB_SHA: SHA, GITHUB_RUN_ID: '1' }, new Date('2026-01-01'));
    const second = envelope('bytes', data, { GITHUB_SHA: BASE, GITHUB_RUN_ID: '2' }, new Date('2026-06-01'));
    expect(first.contentHash).toBe(second.contentHash);
    expect(first).toMatchObject({ schema: SCHEMA, part: 'bytes', meta: { sha: SHA, runId: '1', event: 'local' } });
  });

  it('files evidence under the PR head on a pull request', () => {
    expect(envelope('bytes', {}, { GITHUB_SHA: 'merge-commit', EVIDENCE_SHA: SHA }).meta.sha).toBe(SHA);
  });

  it('hashes a directory by relative path and content, and can leave timestamped files out', () => {
    const make = (pdf) => {
      const dir = tempDir('evidence-test-');
      mkdirSync(path.join(dir, 'sub'));
      writeFileSync(path.join(dir, 'sub', 'manifesto.html'), '<p>same</p>');
      writeFileSync(path.join(dir, 'manifesto.pdf'), pdf);
      return dir;
    };
    const [one, two] = [make('CreationDate 1'), make('CreationDate 2')];
    expect(hashDirectory(one).hash).not.toBe(hashDirectory(two).hash);
    const exclude = (rel) => rel.endsWith('.pdf');
    expect(hashDirectory(one, { exclude }).hash).toBe(hashDirectory(two, { exclude }).hash);
    expect(hashDirectory(one, { exclude }).files.map((f) => f.path)).toEqual(['sub/manifesto.html']);
  });

  it("reads a JSON part's own content hash rather than hashing its bytes", () => {
    const dir = tempDir('evidence-test-');
    const part = envelope('bytes', { a: 1 });
    writeFileSync(path.join(dir, 'bytes.json'), JSON.stringify(part));
    expect(hashOf(path.join(dir, 'bytes.json'))).toBe(part.contentHash);
    expect(hashOf(path.join(dir, 'missing.json'))).toBeNull();
  });
});

describe('durable locations', () => {
  it('starts a release each UTC day', () => {
    expect(releaseTag(new Date('2027-01-02T00:00:00Z'))).toBe('evidence-2027-01-02');
    expect(releaseTag(new Date('2027-01-02T23:59:59Z'))).toBe('evidence-2027-01-02');
    // A commit's time carries its author's offset; the day is still UTC's.
    expect(releaseTag(new Date('2027-01-03T00:30:00+01:00'))).toBe('evidence-2027-01-02');
  });

  it('looks for a commit in its day, then its week from before that, then beside them', () => {
    expect(releaseTagsFor([new Date('2026-12-30T12:00:00Z')])).toEqual([
      'evidence-2026-12-30',
      'evidence-2026-W53',
      'evidence-2026-12-31',
      'evidence-2026-12-29',
      'evidence-2027-W01',
      'evidence-2026-W52',
    ]);
    // Committed and authored either side of midnight: both days first, nothing twice.
    const tags = releaseTagsFor([new Date('2027-01-03T00:05:00Z'), new Date('2027-01-02T23:55:00Z')]);
    expect(tags.slice(0, 2)).toEqual(['evidence-2027-01-03', 'evidence-2027-01-02']);
    expect(new Set(tags).size).toBe(tags.length);
    expect(releaseTagsFor([])).toEqual([]);
  });

  it('names the weekly releases by ISO week', () => {
    expect(weeklyReleaseTag(new Date('2026-12-07T10:00:00Z'))).toBe('evidence-2026-W50');
    expect(weeklyReleaseTag(new Date('2026-12-06T23:59:00Z'))).toBe('evidence-2026-W49');
    // ISO weeks belong to the year their Thursday is in.
    expect(weeklyReleaseTag(new Date('2027-01-01T00:00:00Z'))).toBe('evidence-2026-W53');
    expect(weeklyReleaseTag(new Date('2025-12-29T00:00:00Z'))).toBe('evidence-2026-W01');
  });

  it('publishes JSON parts plainly and packs the rest by group, shards together', () => {
    expect(durableLocation('bytes', SHA, RELEASE)).toEqual({ release: RELEASE, asset: `${SHA}-bytes.json`, member: null });
    expect(durableLocation('api', SHA, RELEASE)).toEqual({ release: RELEASE, asset: `${SHA}-api.tar.gz`, member: 'api/' });
    expect(durableLocation('snapshots-2', SHA, RELEASE)).toEqual({ release: RELEASE, asset: `${SHA}-snapshots.tar.gz`, member: 'snapshots-2/' });
    expect(assetGroup('telemetry-unit')).toBe('telemetry');
    expect(assetGroup('telemetry-visual-3')).toBe('telemetry');
    expect(assetGroup('playwright-report-1')).toBe('playwright-report');
  });

  it('separates the ephemeral tier from the durable one', () => {
    expect(tierOf('pull_request')).toBe('ephemeral');
    expect(tierOf('merge_group')).toBe('ephemeral');
    expect(tierOf('push')).toBe('durable');
    expect(publishedRun({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main' })).toBe(true);
    expect(publishedRun({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.0.0' })).toBe(false);
    expect(publishedRun({ GITHUB_EVENT_NAME: 'schedule', GITHUB_REF: 'refs/heads/main' })).toBe(true);
    expect(publishedRun({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main' })).toBe(false);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.0.0' })).toBe(true);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main' })).toBe(true);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main' })).toBe(false);
  });
});

describe('planPart — the dedupe rule', () => {
  const stored = {
    sha: BASE,
    manifest: { parts: { bytes: { status: 'stored', contentHash: 'sha256:x', ...durableLocation('bytes', BASE, RELEASE) } } },
  };

  it('stores everything on a tag or dispatch', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: true, base: stored })).toMatchObject({ status: 'stored', store: true });
  });

  it('points an unchanged part at the release asset its base stored', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: stored })).toEqual({
      part: 'bytes',
      status: 'same-as',
      store: false,
      contentHash: 'sha256:x',
      sameAs: BASE,
      release: RELEASE,
      asset: `${BASE}-bytes.json`,
      member: null,
    });
  });

  it('stores a changed part, a part the base never recorded, and any part with no base', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:y', full: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'import-graph', hash: 'sha256:x', full: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: null }).store).toBe(true);
  });

  it('never points at an ephemeral entry, which has no release', () => {
    const ephemeral = { sha: BASE, manifest: { parts: { bytes: { status: 'stored', contentHash: 'sha256:x', artifact: artifactName('bytes', BASE) } } } };
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: ephemeral }).store).toBe(true);
  });

  it("copies a same-as base's target, so a chain is one hop", () => {
    const chained = {
      sha: BASE,
      manifest: { parts: { bytes: { status: 'same-as', contentHash: 'sha256:x', sameAs: OLDER, ...durableLocation('bytes', OLDER, 'evidence-2026-W48') } } },
    };
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: chained })).toMatchObject({
      sameAs: OLDER,
      release: 'evidence-2026-W48',
      asset: `${OLDER}-bytes.json`,
    });
  });

  it('always stores a part that never dedupes, and records an unproduced one as absent', () => {
    expect(planPart({ part: 'telemetry-unit', hash: 'sha256:t', full: false, dedupe: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'bytes', hash: null, full: false, base: stored })).toEqual({ part: 'bytes', status: 'absent', store: false });
  });
});

describe('complementTarget', () => {
  it('completes a partial walkthrough from wherever the base set durably lives', () => {
    const stored = { sha: BASE, manifest: { parts: { walkthrough: { status: 'stored', ...durableLocation('walkthrough', BASE, RELEASE) } } } };
    expect(complementTarget('walkthrough', stored)).toEqual({ sha: BASE, release: RELEASE, asset: `${BASE}-walkthrough.tar.gz`, member: 'walkthrough/' });
    const reused = { sha: BASE, manifest: { parts: { walkthrough: { status: 'same-as', sameAs: OLDER, ...durableLocation('walkthrough', OLDER, RELEASE) } } } };
    expect(complementTarget('walkthrough', reused)).toMatchObject({ sha: OLDER, asset: `${OLDER}-walkthrough.tar.gz` });
    expect(complementTarget('walkthrough', { sha: BASE, manifest: { parts: {} } })).toBeNull();
  });
});

describe('buildManifest', () => {
  const meta = { sha: SHA, ref: 'refs/heads/main', event: 'push', runId: '9', generatedAt: 't' };
  const fragments = [
    { part: 'bytes', status: 'stored', contentHash: 'sha256:1', store: true },
    { part: 'snapshots-1', status: 'stored', contentHash: 'sha256:3', store: true },
    { part: 'api', status: 'same-as', contentHash: 'sha256:2', sameAs: BASE, ...durableLocation('api', BASE, RELEASE) },
  ];
  const manifest = buildManifest({ source: 'ci', mode: 'full', storage: 'durable', release: RELEASE, meta, fragments });

  it('carries schema, run metadata, tier and release', () => {
    expect(manifest).toMatchObject({ schema: SCHEMA, kind: 'evidence-manifest', source: 'ci', mode: 'full', storage: 'durable', release: RELEASE, meta, retentionDays: 7 });
  });

  it("gives a stored part its artifact and its release asset, and a same-as part its target's", () => {
    expect(manifest.parts.bytes).toMatchObject({ status: 'stored', artifact: `evidence-bytes-${SHA}`, release: RELEASE, asset: `${SHA}-bytes.json`, member: null });
    expect(manifest.parts['snapshots-1']).toMatchObject({ asset: `${SHA}-snapshots.tar.gz`, member: 'snapshots-1/' });
    expect(manifest.parts.api).toMatchObject({ status: 'same-as', sameAs: BASE, asset: `${BASE}-api.tar.gz`, member: 'api/' });
  });

  it('keeps an ephemeral run to artifacts only', () => {
    const pr = buildManifest({ source: 'ci', mode: 'smoke', storage: 'ephemeral', meta, fragments });
    expect(pr).toMatchObject({ storage: 'ephemeral', release: null, retentionDays: 14 });
    expect(pr.parts.bytes.asset).toBeUndefined();
    expect(pr.parts.bytes.artifact).toBe(`evidence-bytes-${SHA}`);
  });

  it('lists every known part, so an absent one is stated rather than missing', () => {
    expect(Object.keys(manifest.parts).sort()).toEqual(Object.keys(KNOWN_PARTS.ci).sort());
    expect(manifest.parts['import-graph'].status).toBe('absent');
  });

  it('checks the plan against what the run really uploaded', () => {
    const checked = buildManifest({
      source: 'ci',
      mode: 'smoke',
      storage: 'durable',
      release: RELEASE,
      meta,
      uploaded: new Set([`evidence-telemetry-unit-${SHA}`]),
      fragments: [{ part: 'bytes', status: 'stored', contentHash: 'sha256:1' }],
    });
    expect(checked.parts['telemetry-unit']).toMatchObject({ status: 'stored', asset: `${SHA}-telemetry.tar.gz`, member: 'telemetry-unit/' });
    expect(checked.parts.bytes.status).toBe('missing');
    expect(checked.parts.bytes.asset).toBeUndefined();
    expect(checked.parts['playwright-report-1'].status).toBe('absent');
  });

  it('files the queue run\'s telemetry under the main commit it tested, and nothing else of its', () => {
    const uploads = ['telemetry-unit', 'telemetry-visual-1', 'bytes', 'api'].map((part) => `evidence-${part}-${SHA}`);
    const merged = buildManifest({
      source: 'ci',
      mode: 'full',
      storage: 'durable',
      release: RELEASE,
      meta,
      uploaded: new Set([`evidence-bytes-${SHA}`, `evidence-telemetry-visual-1-${SHA}`]),
      tested: { runId: '42', uploaded: new Set(uploads) },
      fragments: [{ part: 'bytes', status: 'stored', contentHash: 'sha256:1' }],
    });
    expect(merged.parts['telemetry-unit']).toMatchObject({ status: 'stored', runId: '42', asset: `${SHA}-telemetry.tar.gz`, member: 'telemetry-unit/' });
    // This run's own upload wins over the queue's.
    expect(merged.parts['telemetry-visual-1'].runId).toBeUndefined();
    expect(merged.parts.bytes.runId).toBeUndefined();
    // A part this run should have produced itself stays absent: it is not hidden by the queue's.
    expect(merged.parts.api.status).toBe('absent');
    expect(merged.parts['telemetry-visual-2'].status).toBe('absent');
  });

  it("points at the other workflows' evidence for the same commit, not at itself", () => {
    expect(manifest.elsewhere.visual.artifact).toBe(`evidence-visual-${SHA}`);
    expect(manifest.elsewhere['manifest-ci']).toBeUndefined();
  });
});

describe('publishPlan', () => {
  it('counts one asset per JSON part, one per group, and the manifest', () => {
    const manifest = buildManifest({
      source: 'ci',
      mode: 'full',
      storage: 'durable',
      release: RELEASE,
      meta: { sha: SHA },
      fragments: [
        { part: 'bytes', status: 'stored', contentHash: 'h' },
        { part: 'import-graph', status: 'same-as', contentHash: 'h', sameAs: BASE, ...durableLocation('import-graph', BASE, RELEASE) },
        { part: 'api', status: 'stored', contentHash: 'h' },
        { part: 'snapshots-1', status: 'stored', contentHash: 'h' },
        { part: 'snapshots-2', status: 'stored', contentHash: 'h' },
        { part: 'telemetry-unit', status: 'stored', contentHash: 'h' },
        { part: 'telemetry-visual-1', status: 'stored', contentHash: 'h' },
      ],
    });
    const plan = publishPlan(manifest);
    expect(plan.json).toEqual([{ part: 'bytes', asset: `${SHA}-bytes.json` }]);
    expect(plan.tarballs).toEqual([
      { asset: `${SHA}-api.tar.gz`, members: ['api'] },
      { asset: `${SHA}-snapshots.tar.gz`, members: ['snapshots-1', 'snapshots-2'] },
      { asset: `${SHA}-telemetry.tar.gz`, members: ['telemetry-unit', 'telemetry-visual-1'] },
    ]);
    expect(plan.manifest).toBe(`${SHA}-manifest-ci.json`);
    expect(plan.count).toBe(5);
  });

  it('keeps the worst-case commit far enough under the limit for the busiest day on record', () => {
    // Every part stored, every shard failed: the most assets one commit can add.
    const all = (source) =>
      publishPlan(
        buildManifest({
          source,
          mode: 'full',
          storage: 'durable',
          release: RELEASE,
          meta: { sha: SHA },
          fragments: Object.keys(KNOWN_PARTS[source]).map((part) => ({ part, status: 'stored', contentHash: 'h' })),
        }),
      ).count;
    const perPush = all('ci') + all('reports');
    expect(perPush).toBe(10);
    // 90 pushes to main on 2026-12-30, the most in any day so far, and the nightly walkthrough.
    expect(90 * perPush + all('walkthrough')).toBeLessThan(RELEASE_ASSET_LIMIT);
  });
});

describe('resolve', () => {
  const at = (sha, part) => ({ status: 'stored', ...durableLocation(part, sha, RELEASE) });
  const manifests = {
    [SHA]: { parts: { bytes: { status: 'same-as', sameAs: BASE } } },
    [BASE]: { parts: { bytes: { status: 'same-as', sameAs: OLDER } } },
    [OLDER]: { parts: { bytes: at(OLDER, 'bytes') } },
  };
  const load = async (sha) => manifests[sha] ?? null;

  it('follows same-as to the release asset of the commit that stored the part', async () => {
    await expect(resolve('bytes', SHA, load)).resolves.toMatchObject({ sha: OLDER, release: RELEASE, asset: `${OLDER}-bytes.json`, member: null });
  });

  it('returns null for a part nobody stored, and refuses a cycle', async () => {
    await expect(resolve('reports', SHA, load)).resolves.toBeNull();
    const loop = { [SHA]: { parts: { bytes: { status: 'same-as', sameAs: BASE } } }, [BASE]: { parts: { bytes: { status: 'same-as', sameAs: SHA } } } };
    await expect(resolve('bytes', SHA, async (sha) => loop[sha])).rejects.toThrow(/cycle/);
  });
});

describe('walkthrough captures', () => {
  it('indexes captures by their content-addressed names, and keeps only what the base lacks', () => {
    const dir = tempDir('evidence-walk-');
    mkdirSync(path.join(dir, 'data'));
    writeFileSync(path.join(dir, 'data', 'aaa.png'), 'one');
    writeFileSync(path.join(dir, 'data', 'bbb.png'), 'three');
    writeFileSync(path.join(dir, 'index.html'), '<html>');
    const index = walkthroughIndex(dir);
    expect(index.captures).toEqual([
      { name: 'aaa.png', bytes: 3 },
      { name: 'bbb.png', bytes: 5 },
    ]);
    expect(index.totals).toEqual({ files: 2, bytes: 8 });
    expect(capturesToKeep(index, { captures: [{ name: 'aaa.png', bytes: 3 }] })).toEqual(['bbb.png']);
    expect(capturesToKeep(index, null)).toEqual(['aaa.png', 'bbb.png']);
  });
});

describe('tarMember', () => {
  it('reads one file out of a tarball packed the way publish packs one, long paths included', () => {
    const stage = tempDir('evidence-tar-');
    const deep = `api/surface/dist/${'nested/'.repeat(40)}index.d.ts`;
    mkdirSync(path.join(stage, 'api/surface', path.dirname(deep.slice('api/surface/'.length))), { recursive: true });
    writeFileSync(path.join(stage, 'api/surface/report.d.ts'), 'export { Button };\n');
    writeFileSync(path.join(stage, deep), 'declare const deep: 1;\n');
    const out = path.join(tempDir('evidence-tgz-'), 'api.tar.gz');
    execFileSync('tar', ['-czf', out, '-C', stage, ...readdirSync(stage).sort()]);
    const gz = readFileSync(out);
    expect(tarMember(gz, 'api/surface/report.d.ts')?.toString()).toBe('export { Button };\n');
    expect(tarMember(gz, deep)?.toString()).toBe('declare const deep: 1;\n');
    expect(tarMember(gz, 'api/surface/missing.d.ts')).toBeNull();
    // Archives published before members were named hold `./api/…`; still read.
    const dotted = path.join(tempDir('evidence-tgz-'), 'api.tar.gz');
    execFileSync('tar', ['-czf', dotted, '-C', stage, '.']);
    expect(tarMember(readFileSync(dotted), 'api/surface/report.d.ts')?.toString()).toBe('export { Button };\n');
  });
});

/** A minimal zip writer: one entry stored, the rest deflated, as the reporter's zip.js may write either. */
function zip(entries) {
  const locals = [];
  const central = [];
  let offset = 0;
  Object.entries(entries).forEach(([name, text], i) => {
    const raw = Buffer.from(text);
    const method = i === 0 ? 0 : 8;
    const body = method ? deflateRawSync(raw) : raw;
    const nameBytes = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(method, 10);
    header.writeUInt32LE(body.length, 20);
    header.writeUInt32LE(raw.length, 24);
    header.writeUInt16LE(nameBytes.length, 28);
    header.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, body);
    central.push(header, nameBytes);
    offset += 30 + nameBytes.length + body.length;
  });
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** A walkthrough report's index.html with the reporter's embedded data, as Playwright 1.62 writes it. */
function reportHtml(tests) {
  const file = { fileId: 'f1', fileName: 'walkthrough.spec.ts', tests: tests.map(([title, attachments], i) => ({
    testId: `t${i}`,
    title,
    path: ['Storybook walkthrough'],
    duration: 1000 + i,
    results: [{ duration: 900 + i, startTime: `2026-12-0${i + 1}T00:00:00Z`, attachments: Object.entries(attachments).map(([name, data]) => ({ name, contentType: 'image/png', path: `data/${data}` })) }],
  })) };
  const archive = zip({ 'report.json': JSON.stringify({ files: [{ fileId: 'f1' }], startTime: Date.now() }), 'f1.json': JSON.stringify(file) });
  return `<html><template id="playwrightReportBase64">data:application/zip;base64,${archive.toString('base64')}</template></html>`;
}

describe('walkthrough identity', () => {
  it("reads which capture each story shows on each level from the report's embedded data, without timings", () => {
    const dir = tempDir('evidence-stories-');
    writeFileSync(path.join(dir, 'index.html'), reportHtml([['Button / Primary', { dark: 'aaa.png', sketch: 'bbb.png' }], ['Badge / Default', { dark: 'ccc.png' }]]));
    expect(walkthroughStories(dir)).toEqual({
      'Storybook walkthrough › Badge / Default': { dark: 'ccc.png' },
      'Storybook walkthrough › Button / Primary': { dark: 'aaa.png', sketch: 'bbb.png' },
    });
  });

  it('tells a renamed or swapped story apart even when the capture set is the same', () => {
    const before = tempDir('evidence-stories-');
    const after = tempDir('evidence-stories-');
    for (const dir of [before, after]) {
      mkdirSync(path.join(dir, 'data'));
      writeFileSync(path.join(dir, 'data', 'aaa.png'), 'one');
      writeFileSync(path.join(dir, 'data', 'bbb.png'), 'two');
    }
    writeFileSync(path.join(before, 'index.html'), reportHtml([['A', { dark: 'aaa.png' }], ['B', { dark: 'bbb.png' }]]));
    writeFileSync(path.join(after, 'index.html'), reportHtml([['A', { dark: 'bbb.png' }], ['B', { dark: 'aaa.png' }]]));
    const a = walkthroughIndex(before);
    const b = walkthroughIndex(after);
    expect(a.captures).toEqual(b.captures);
    const identity = (index) => contentHash({ captures: index.captures, stories: index.stories, totals: index.totals });
    expect(identity(a)).not.toBe(identity(b));
    // Pruning stays keyed on captures alone.
    expect(capturesToKeep(b, a)).toEqual([]);
  });

  it('falls back to the listing alone when the report has no embedded data', () => {
    const dir = tempDir('evidence-stories-');
    writeFileSync(path.join(dir, 'index.html'), '<html>');
    expect(walkthroughStories(dir)).toBeNull();
    expect(walkthroughStories(path.join(dir, 'nowhere'))).toBeNull();
  });
});

describe('report set completeness', () => {
  it('counts which PDFs exist in the identity but not their bytes', () => {
    const dir = tempDir('evidence-reports-');
    const exclude = (rel) => /^(?!(manifesto|compendium)\.(html|pdf)$)/.test(rel);
    const nameOnly = (rel) => /\.pdf$/.test(rel);
    writeFileSync(path.join(dir, 'manifesto.html'), '<m>');
    writeFileSync(path.join(dir, 'compendium.html'), '<c>');
    writeFileSync(path.join(dir, 'manifesto.pdf'), 'CreationDate 1');
    writeFileSync(path.join(dir, 'build.log'), 'noise');
    const partial = hashDirectory(dir, { exclude, nameOnly }).hash;
    writeFileSync(path.join(dir, 'compendium.pdf'), 'CreationDate 1');
    const complete = hashDirectory(dir, { exclude, nameOnly }).hash;
    expect(complete).not.toBe(partial);
    writeFileSync(path.join(dir, 'compendium.pdf'), 'CreationDate 2');
    writeFileSync(path.join(dir, 'build.log'), 'other noise');
    expect(hashDirectory(dir, { exclude, nameOnly }).hash).toBe(complete);
  });
});

describe('complement', () => {
  it('is nothing when the base recorded its walkthrough as missing or ephemeral', () => {
    expect(complementTarget('walkthrough', { sha: BASE, manifest: { parts: { walkthrough: { status: 'missing', contentHash: 'sha256:x' } } } })).toBeNull();
    expect(complementTarget('walkthrough', { sha: BASE, manifest: { parts: { walkthrough: { status: 'stored', contentHash: 'sha256:x', artifact: 'a' } } } })).toBeNull();
    expect(complementTarget('walkthrough', null)).toBeNull();
  });
});

describe('writePartSafely', () => {
  it('warns instead of throwing when the evidence directory cannot be written', () => {
    const dir = tempDir('evidence-safe-');
    writeFileSync(path.join(dir, 'blocked'), 'a file where a directory should be');
    const target = path.join(dir, 'blocked', 'import-graph.json');
    expect(writePartSafely(target, 'import-graph', { ok: true })).toBe(false);
    expect(writePartSafely(path.join(dir, 'ok', 'import-graph.json'), 'import-graph', { ok: true })).toBe(true);
    expect(existsSync(path.join(dir, 'ok', 'import-graph.json'))).toBe(true);
  });
});

describe('partsLost — a publish retry never replaces more with less', () => {
  const published = {
    parts: {
      'snapshots-1': { status: 'stored', asset: `${SHA}-snapshots.tar.gz`, member: 'snapshots-1/' },
      'snapshots-2': { status: 'stored', asset: `${SHA}-snapshots.tar.gz`, member: 'snapshots-2/' },
      bytes: { status: 'stored', asset: `${SHA}-bytes.json` },
      api: { status: 'same-as', sameAs: BASE },
    },
  };
  it('names the parts an incomplete retry could not fetch', () => {
    const retry = { parts: { ...published.parts, 'snapshots-2': { status: 'missing' } } };
    expect(partsLost(published, retry)).toEqual(['snapshots-2']);
  });
  it('lets a complete retry, or a first publish, through', () => {
    expect(partsLost(published, published)).toEqual([]);
    expect(partsLost(null, published)).toEqual([]);
    const earlierPartial = { parts: { ...published.parts, 'snapshots-2': { status: 'missing' } } };
    expect(partsLost(earlierPartial, published)).toEqual([]);
  });
});

describe('stored renders as a "before"', () => {
  const report = (status, extra = {}) => ({
    stats: { duration: 12.5 },
    suites: [{ title: 'visual.spec.ts', specs: [{ title: 'card', tests: [{ projectName: 'chromium', status, results: [{ duration: 3 }] }] }] }],
    ...extra,
  });
  const complete = { image: 'abc', suites: [{ title: 'visual.spec.ts', suites: [], specs: [{ title: 'card', tests: [{ projectName: 'chromium', status: 'expected' }] }] }] };

  it('marks a set complete with its cases and image, and nothing that differs between runs', () => {
    expect(completeRun(report('expected'), 'abc')).toEqual(complete);
    expect(completeRun(report('flaky'), 'abc')).toEqual(complete);
  });

  it('does not mark a set with a failed case, a failed run or no cases', () => {
    expect(completeRun(report('unexpected'), 'abc')).toBeNull();
    expect(completeRun(report('expected', { errors: [{ message: 'no server' }] }), 'abc')).toBeNull();
    expect(completeRun({ suites: [] }, 'abc')).toBeNull();
    expect(completeRun(null, 'abc')).toBeNull();
  });

  it('uses the shards together, and only when every one is complete and from this image', () => {
    expect(mergeRuns([complete, complete], 'abc').suites).toHaveLength(2);
    expect(mergeRuns([complete, null], 'abc')).toBeNull();
    expect(mergeRuns([complete, complete], 'other')).toBeNull();
    expect(mergeRuns([], 'abc')).toBeNull();
  });
});

describe('repoFromRemote', () => {
  it('reads owner/name from ssh, scp-like and https remotes', () => {
    expect(repoFromRemote('git@github.com:umbound/design-system.git\n')).toBe('umbound/design-system');
    expect(repoFromRemote('ssh://git@github.com/umbound/design-system.git')).toBe('umbound/design-system');
    expect(repoFromRemote('https://github.com/umbound/design-system')).toBe('umbound/design-system');
    expect(repoFromRemote('https://github.com/umbound/design-system.git/')).toBe('umbound/design-system');
  });
  it('is null for anything that is not a GitHub remote', () => {
    expect(repoFromRemote('https://gitlab.com/a/b.git')).toBeNull();
    expect(repoFromRemote('')).toBeNull();
    expect(repoFromRemote(undefined)).toBeNull();
  });
});
