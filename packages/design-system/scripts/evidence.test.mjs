import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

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
  planPart,
  publishPlan,
  releaseTag,
  resolve,
  tarMember,
  storesEverything,
  publishedRun,
  tierOf,
  walkthroughIndex,
} from './evidence.mjs';
import { REPO_ROOT } from './repo-root.mjs';

const SHA = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const OLDER = 'c'.repeat(40);
const WEEK = 'evidence-2026-W49';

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
  it('rolls releases weekly by ISO week', () => {
    expect(releaseTag(new Date('2026-12-07T10:00:00Z'))).toBe('evidence-2026-W50');
    expect(releaseTag(new Date('2026-12-06T23:59:00Z'))).toBe('evidence-2026-W49');
    // ISO weeks belong to the year their Thursday is in.
    expect(releaseTag(new Date('2027-01-01T00:00:00Z'))).toBe('evidence-2026-W53');
    expect(releaseTag(new Date('2025-12-29T00:00:00Z'))).toBe('evidence-2026-W01');
  });

  it('publishes JSON parts plainly and packs the rest by group, shards together', () => {
    expect(durableLocation('bytes', SHA, WEEK)).toEqual({ release: WEEK, asset: `${SHA}-bytes.json`, member: null });
    expect(durableLocation('api', SHA, WEEK)).toEqual({ release: WEEK, asset: `${SHA}-api.tar.gz`, member: 'api/' });
    expect(durableLocation('snapshots-2', SHA, WEEK)).toEqual({ release: WEEK, asset: `${SHA}-snapshots.tar.gz`, member: 'snapshots-2/' });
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
    expect(publishedRun({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main' })).toBe(false);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.0.0' })).toBe(true);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main' })).toBe(true);
    expect(storesEverything({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main' })).toBe(false);
  });
});

describe('planPart — the dedupe rule', () => {
  const stored = {
    sha: BASE,
    manifest: { parts: { bytes: { status: 'stored', contentHash: 'sha256:x', ...durableLocation('bytes', BASE, WEEK) } } },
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
      release: WEEK,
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
    const stored = { sha: BASE, manifest: { parts: { walkthrough: { status: 'stored', ...durableLocation('walkthrough', BASE, WEEK) } } } };
    expect(complementTarget('walkthrough', stored)).toEqual({ sha: BASE, release: WEEK, asset: `${BASE}-walkthrough.tar.gz`, member: 'walkthrough/' });
    const reused = { sha: BASE, manifest: { parts: { walkthrough: { status: 'same-as', sameAs: OLDER, ...durableLocation('walkthrough', OLDER, WEEK) } } } };
    expect(complementTarget('walkthrough', reused)).toMatchObject({ sha: OLDER, asset: `${OLDER}-walkthrough.tar.gz` });
    expect(complementTarget('walkthrough', { sha: BASE, manifest: { parts: {} } })).toBeNull();
  });
});

describe('buildManifest', () => {
  const meta = { sha: SHA, ref: 'refs/heads/main', event: 'push', runId: '9', generatedAt: 't' };
  const fragments = [
    { part: 'bytes', status: 'stored', contentHash: 'sha256:1', store: true },
    { part: 'snapshots-1', status: 'stored', contentHash: 'sha256:3', store: true },
    { part: 'api', status: 'same-as', contentHash: 'sha256:2', sameAs: BASE, ...durableLocation('api', BASE, WEEK) },
  ];
  const manifest = buildManifest({ source: 'ci', mode: 'full', storage: 'durable', release: WEEK, meta, fragments });

  it('carries schema, run metadata, tier and release', () => {
    expect(manifest).toMatchObject({ schema: SCHEMA, kind: 'evidence-manifest', source: 'ci', mode: 'full', storage: 'durable', release: WEEK, meta, retentionDays: 7 });
  });

  it("gives a stored part its artifact and its release asset, and a same-as part its target's", () => {
    expect(manifest.parts.bytes).toMatchObject({ status: 'stored', artifact: `evidence-bytes-${SHA}`, release: WEEK, asset: `${SHA}-bytes.json`, member: null });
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
      release: WEEK,
      meta,
      uploaded: new Set([`evidence-telemetry-unit-${SHA}`]),
      fragments: [{ part: 'bytes', status: 'stored', contentHash: 'sha256:1' }],
    });
    expect(checked.parts['telemetry-unit']).toMatchObject({ status: 'stored', asset: `${SHA}-telemetry.tar.gz`, member: 'telemetry-unit/' });
    expect(checked.parts.bytes.status).toBe('missing');
    expect(checked.parts.bytes.asset).toBeUndefined();
    expect(checked.parts['playwright-report-1'].status).toBe('absent');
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
      release: WEEK,
      meta: { sha: SHA },
      fragments: [
        { part: 'bytes', status: 'stored', contentHash: 'h' },
        { part: 'import-graph', status: 'same-as', contentHash: 'h', sameAs: BASE, ...durableLocation('import-graph', BASE, WEEK) },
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

  it('keeps the worst-case commit far enough under the limit for the busiest week on record', () => {
    // Every part stored, every shard failed: the most assets one commit can add.
    const all = (source) =>
      publishPlan(
        buildManifest({
          source,
          mode: 'full',
          storage: 'durable',
          release: WEEK,
          meta: { sha: SHA },
          fragments: Object.keys(KNOWN_PARTS[source]).map((part) => ({ part, status: 'stored', contentHash: 'h' })),
        }),
      ).count;
    const perCommit = all('ci') + all('reports') + all('walkthrough');
    expect(perCommit).toBe(12);
    // 70 main commits in ISO week 2026-W37, the most in any week so far.
    expect(70 * perCommit).toBeLessThan(RELEASE_ASSET_LIMIT);
  });
});

describe('resolve', () => {
  const at = (sha, part) => ({ status: 'stored', ...durableLocation(part, sha, WEEK) });
  const manifests = {
    [SHA]: { parts: { bytes: { status: 'same-as', sameAs: BASE } } },
    [BASE]: { parts: { bytes: { status: 'same-as', sameAs: OLDER } } },
    [OLDER]: { parts: { bytes: at(OLDER, 'bytes') } },
  };
  const load = async (sha) => manifests[sha] ?? null;

  it('follows same-as to the release asset of the commit that stored the part', async () => {
    await expect(resolve('bytes', SHA, load)).resolves.toMatchObject({ sha: OLDER, release: WEEK, asset: `${OLDER}-bytes.json`, member: null });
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
    execFileSync('tar', ['-czf', out, '-C', stage, '.']);
    const gz = readFileSync(out);
    expect(tarMember(gz, 'api/surface/report.d.ts')?.toString()).toBe('export { Button };\n');
    expect(tarMember(gz, deep)?.toString()).toBe('declare const deep: 1;\n');
    expect(tarMember(gz, 'api/surface/missing.d.ts')).toBeNull();
  });
});
