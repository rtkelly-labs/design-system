import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  KNOWN_PARTS,
  SCHEMA,
  artifactName,
  buildManifest,
  canonical,
  capturesToKeep,
  complementTarget,
  contentHash,
  dataBranchPath,
  envelope,
  hashDirectory,
  hashOf,
  isFullRun,
  planPart,
  resolve,
  walkthroughIndex,
  withinRetention,
} from './evidence.mjs';

const SHA = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const OLDER = 'c'.repeat(40);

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
    const env = { GITHUB_SHA: 'merge-commit', EVIDENCE_SHA: SHA };
    expect(envelope('bytes', {}, env).meta.sha).toBe(SHA);
  });

  it('hashes a directory by relative path and content, and can leave timestamped files out', () => {
    const make = (pdf) => {
      const dir = mkdtempSync(path.join(os.tmpdir(), 'evidence-test-'));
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

  it('reads a JSON part\'s own content hash rather than hashing its bytes', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'evidence-test-'));
    const part = envelope('bytes', { a: 1 });
    writeFileSync(path.join(dir, 'bytes.json'), JSON.stringify(part));
    expect(hashOf(path.join(dir, 'bytes.json'))).toBe(part.contentHash);
    expect(hashOf(path.join(dir, 'missing.json'))).toBeNull();
  });
});

describe('planPart — the dedupe rule', () => {
  const stored = { sha: BASE, manifest: { parts: { bytes: { status: 'stored', contentHash: 'sha256:x', artifact: artifactName('bytes', BASE) } } } };

  it('stores everything on a full run (main is the spine)', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: true, base: stored })).toMatchObject({ status: 'stored', store: true });
  });

  it('points an unchanged PR part at the base that stored it', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: stored })).toEqual({
      part: 'bytes',
      status: 'same-as',
      store: false,
      contentHash: 'sha256:x',
      sameAs: BASE,
      artifact: `evidence-bytes-${BASE}`,
    });
  });

  it('stores a changed part, a part the base never recorded, and any part with no base', () => {
    expect(planPart({ part: 'bytes', hash: 'sha256:y', full: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'import-graph', hash: 'sha256:x', full: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: null }).store).toBe(true);
  });

  it('fails open when the base artifact has expired', () => {
    const decision = planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: stored, artifactAlive: () => false });
    expect(decision).toMatchObject({ status: 'stored', store: true });
  });

  it('copies a same-as base\'s target, so a chain is one hop', () => {
    const chained = { sha: BASE, manifest: { parts: { bytes: { status: 'same-as', contentHash: 'sha256:x', sameAs: OLDER, artifact: artifactName('bytes', OLDER) } } } };
    expect(planPart({ part: 'bytes', hash: 'sha256:x', full: false, base: chained })).toMatchObject({ sameAs: OLDER, artifact: `evidence-bytes-${OLDER}` });
  });

  it('always stores a part that never dedupes, and records an unproduced one as absent', () => {
    expect(planPart({ part: 'telemetry-unit', hash: 'sha256:t', full: false, dedupe: false, base: stored }).store).toBe(true);
    expect(planPart({ part: 'bytes', hash: null, full: false, base: stored })).toEqual({ part: 'bytes', status: 'absent', store: false });
  });

  it('treats pull requests and the merge queue as deduped, everything else as full', () => {
    expect(isFullRun('push')).toBe(true);
    expect(isFullRun('workflow_dispatch')).toBe(true);
    expect(isFullRun('pull_request')).toBe(false);
    expect(isFullRun('merge_group')).toBe(false);
  });
});

describe('buildManifest', () => {
  const meta = { sha: SHA, ref: 'refs/pull/1/merge', event: 'pull_request', runId: '9', generatedAt: 't' };
  const manifest = buildManifest({
    source: 'ci',
    mode: 'smoke',
    meta,
    fragments: [
      { part: 'bytes', status: 'stored', contentHash: 'sha256:1', store: true },
      { part: 'api', status: 'same-as', contentHash: 'sha256:2', sameAs: BASE, artifact: artifactName('api', BASE) },
    ],
  });

  it('carries schema, run metadata and mode', () => {
    expect(manifest).toMatchObject({ schema: SCHEMA, kind: 'evidence-manifest', source: 'ci', mode: 'smoke', meta, retentionDays: 90, dataBranch: 'evidence/data' });
  });

  it('names a stored part\'s artifact for this sha, and a same-as part\'s for its target', () => {
    expect(manifest.parts.bytes).toMatchObject({ status: 'stored', artifact: `evidence-bytes-${SHA}`, contentHash: 'sha256:1' });
    expect(manifest.parts['api']).toMatchObject({ status: 'same-as', sameAs: BASE, artifact: `evidence-api-${BASE}` });
  });

  it('lists every known part, so an absent one is stated rather than missing', () => {
    expect(Object.keys(manifest.parts).sort()).toEqual(Object.keys(KNOWN_PARTS.ci).sort());
    expect(manifest.parts['import-graph'].status).toBe('absent');
  });

  it('checks the plan against what the run really uploaded', () => {
    const checked = buildManifest({
      source: 'ci',
      mode: 'smoke',
      storage: 'dedupe',
      meta,
      uploaded: new Set([`evidence-telemetry-unit-${SHA}`]),
      fragments: [{ part: 'bytes', status: 'stored', contentHash: 'sha256:1' }],
    });
    expect(checked.storage).toBe('dedupe');
    expect(checked.parts['telemetry-unit']).toMatchObject({ status: 'stored', artifact: `evidence-telemetry-unit-${SHA}` });
    expect(checked.parts.bytes.status).toBe('missing');
    expect(checked.parts['playwright-report-1'].status).toBe('absent');
  });

  it('points at the other workflows\' evidence for the same commit, not at itself', () => {
    expect(manifest.elsewhere.visual.artifact).toBe(`evidence-visual-${SHA}`);
    expect(manifest.elsewhere['manifest-reports'].artifact).toBe(`evidence-manifest-reports-${SHA}`);
    expect(manifest.elsewhere['manifest-ci']).toBeUndefined();
  });
});

describe('complementTarget', () => {
  it('completes a partial walkthrough from the base, or from what the base pointed at', () => {
    const stored = { sha: BASE, manifest: { parts: { walkthrough: { status: 'stored', artifact: artifactName('walkthrough', BASE) } } } };
    expect(complementTarget('walkthrough', stored)).toEqual({ sha: BASE, artifact: `evidence-walkthrough-${BASE}` });
    const reused = { sha: BASE, manifest: { parts: { walkthrough: { status: 'same-as', sameAs: OLDER, artifact: artifactName('walkthrough', OLDER) } } } };
    expect(complementTarget('walkthrough', reused)).toEqual({ sha: OLDER, artifact: `evidence-walkthrough-${OLDER}` });
    expect(complementTarget('walkthrough', { sha: BASE, manifest: { parts: {} } })).toBeNull();
  });
});

describe('dataBranchPath', () => {
  it('files one JSON part, or a raw .d.ts report, under the commit', () => {
    expect(dataBranchPath(SHA, 'bytes', ['parts/bytes/bytes.json'])).toEqual({ from: 'parts/bytes/bytes.json', to: `${SHA}/bytes.json` });
    expect(dataBranchPath(SHA, 'manifest-ci', ['parts/manifest-ci/manifest.json']).to).toBe(`${SHA}/manifest-ci.json`);
    expect(dataBranchPath(SHA, 'api-report', ['p/api-report/api-report.d.ts']).to).toBe(`${SHA}/api-report.d.ts`);
    expect(dataBranchPath(SHA, `evidence-bytes-${SHA}`, ['x/bytes.json']).to).toBe(`${SHA}/evidence-bytes.json`);
  });

  it('skips a part that is not exactly one file it understands', () => {
    expect(dataBranchPath(SHA, 'bytes', [])).toBeNull();
    expect(dataBranchPath(SHA, 'walkthrough-index', ['a/walkthrough-index.json', 'a/run.json'])).toBeNull();
    expect(dataBranchPath(SHA, 'reports', ['r/manifesto.pdf'])).toBeNull();
  });
});

describe('withinRetention', () => {
  it('trusts an artifact inside the 90-day window, with a margin, when the API cannot say', () => {
    const now = new Date('2026-12-07T00:00:00Z');
    expect(withinRetention('2026-11-01T00:00:00Z', now)).toBe(true);
    expect(withinRetention('2026-09-10T00:00:00Z', now)).toBe(false);
    expect(withinRetention(undefined, now)).toBe(false);
  });
});

describe('resolve', () => {
  const manifests = {
    [SHA]: { parts: { bytes: { status: 'same-as', sameAs: BASE } } },
    [BASE]: { parts: { bytes: { status: 'same-as', sameAs: OLDER } } },
    [OLDER]: { parts: { bytes: { status: 'stored', artifact: artifactName('bytes', OLDER) } } },
  };
  const load = async (sha) => manifests[sha] ?? null;

  it('follows same-as to the commit that stored the part', async () => {
    await expect(resolve('bytes', SHA, load)).resolves.toEqual({ sha: OLDER, artifact: `evidence-bytes-${OLDER}` });
  });

  it('returns null for a part nobody stored, and refuses a cycle', async () => {
    await expect(resolve('reports', SHA, load)).resolves.toBeNull();
    const loop = { [SHA]: { parts: { bytes: { status: 'same-as', sameAs: BASE } } }, [BASE]: { parts: { bytes: { status: 'same-as', sameAs: SHA } } } };
    await expect(resolve('bytes', SHA, async (sha) => loop[sha])).rejects.toThrow(/cycle/);
  });
});

describe('walkthrough captures', () => {
  it('indexes captures by their content-addressed names, and keeps only what the base lacks', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'evidence-walk-'));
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
