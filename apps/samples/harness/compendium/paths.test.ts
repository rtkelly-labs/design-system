import assert from 'node:assert/strict';
import test from 'node:test';
import { SAMPLES } from '../../src/samples/registry.ts';
import { SAMPLE_PATHS, pathsForSample, totalPathCount } from './paths.ts';

test('every sample in src/samples/registry.ts has a path group with a default path', () => {
  const registrySlugs = SAMPLES.map((s) => s.slug);
  const pathSlugs = SAMPLE_PATHS.map((g) => g.slug);

  assert.deepEqual(
    [...pathSlugs].sort(),
    [...registrySlugs].sort(),
    'SAMPLE_PATHS must cover every sample in src/samples/registry.ts and no unknown slugs',
  );

  for (const { slug, group } of SAMPLES) {
    const paths = pathsForSample(slug);
    // Pages have states to reach; cards, proposals and the ladder are static.
    if (group !== 'cards' && group !== 'proposals' && slug !== 'atomic-ladder') assert.ok(paths.length >= 2, `sample "${slug}" should exercise at least 2 paths`);
    assert.equal(paths[0]?.id, 'default', `sample "${slug}" must list its default path first`);
    assert.equal(paths[0]?.kind, 'default');
  }
});

test('path ids are unique within each sample and non-empty', () => {
  for (const group of SAMPLE_PATHS) {
    const seen = new Set<string>();
    for (const p of group.paths) {
      assert.match(p.id, /^[a-z0-9-]+$/, `invalid path id "${p.id}" in "${group.slug}"`);
      assert.ok(!seen.has(p.id), `duplicate path id "${p.id}" in "${group.slug}"`);
      seen.add(p.id);
      assert.ok(p.label.trim().length > 0, `empty label for ${group.slug}/${p.id}`);
      assert.ok(p.description.trim().length > 0, `empty description for ${group.slug}/${p.id}`);
    }
  }
  assert.ok(totalPathCount() >= SAMPLES.length * 2);
});

test('pathsForSample throws a clear error for an unknown slug', () => {
  assert.throws(() => pathsForSample('not-a-sample'), /No compendium paths registered/);
});
