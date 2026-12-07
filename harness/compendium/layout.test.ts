import assert from 'node:assert/strict';
import test from 'node:test';
import { renderCompendiumHtml } from './html.ts';
import {
  CONTENT_HEIGHT_MM,
  CONTENT_WIDTH_MM,
  WIDTH_PRESETS,
  computeGridGeometry,
  paginatePlates,
  type PlateRecord,
  type VariantMetadata,
} from './layout.ts';
import { parseCompendiumArgs, parseVariantArg } from './run.ts';

function samplePlate(overrides: Partial<PlateRecord> = {}): PlateRecord {
  const widthId = overrides.widthId ?? 'desktop';
  const preset = WIDTH_PRESETS[widthId];
  return {
    variantId: 'installed',
    sample: 'kanban',
    sampleTitle: 'Kanban board',
    pathId: 'default',
    pathLabel: 'Default board',
    level: 'sketch',
    widthId,
    viewportWidth: preset.width,
    viewportHeight: preset.height,
    weight: 'default',
    weightNoOp: true,
    imagePath: 'plates/sample.png',
    ...overrides,
  };
}

const SAMPLE_VARIANT: VariantMetadata = {
  id: 'installed',
  label: 'git:origin/main',
  samplesSha: 'abcdef1234567890',
  samplesDirty: false,
  designSystemSource: 'git:origin/main',
  designSystemVersion: '0.21.0',
  designSystemSha: '1234567890abcdef',
  designSystemDirty: false,
  weightSupported: false,
};

test('computeGridGeometry stays strictly within A4 printable bounds and preserves aspect ratio', () => {
  const configs: Array<[number, number, 'desktop' | 'phone']> = [
    [1, 2, 'desktop'],
    [2, 2, 'desktop'],
    [2, 1, 'phone'],
    [1, 1, 'phone'],
  ];

  for (const [cols, rows, widthId] of configs) {
    const preset = WIDTH_PRESETS[widthId];
    const g = computeGridGeometry(cols, rows, preset.width, preset.height);

    assert.ok(g.totalWidthMm <= CONTENT_WIDTH_MM + 1e-6, `width overflow for ${cols}x${rows} ${widthId}`);
    assert.ok(g.totalHeightMm <= CONTENT_HEIGHT_MM + 1e-6, `height overflow for ${cols}x${rows} ${widthId}`);
    assert.ok(g.renderedWidthMm <= g.imageMaxWidthMm + 1e-6);
    assert.ok(g.renderedHeightMm <= g.imageMaxHeightMm + 1e-6);

    const expectedAspect = preset.width / preset.height;
    const actualAspect = g.renderedWidthMm / g.renderedHeightMm;
    assert.ok(Math.abs(actualAspect - expectedAspect) < 1e-6, 'aspect ratio must be preserved');
  }
});

test('paginatePlates pairs sketch and midnight on one sheet in single-variant mode', () => {
  const plates: PlateRecord[] = [
    samplePlate({ widthId: 'desktop', level: 'sketch' }),
    samplePlate({ widthId: 'desktop', level: 'midnight' }),
    samplePlate({ widthId: 'phone', level: 'sketch' }),
    samplePlate({ widthId: 'phone', level: 'midnight' }),
  ];

  const sheets = paginatePlates(plates, 1, 2);
  assert.equal(sheets.length, 2);

  // Desktop: 1 column × 2 rows stacked vertically
  assert.equal(sheets[0]!.pageNumber, 2);
  assert.equal(sheets[0]!.geometry.columns, 1);
  assert.equal(sheets[0]!.geometry.rows, 2);
  assert.equal(sheets[0]!.plates.length, 2);

  // Phone: 2 columns × 1 row side by side
  assert.equal(sheets[1]!.pageNumber, 3);
  assert.equal(sheets[1]!.geometry.columns, 2);
  assert.equal(sheets[1]!.geometry.rows, 1);
  assert.equal(sheets[1]!.plates.length, 2);
});

test('paginatePlates puts variants side by side in comparison mode', () => {
  const plates: PlateRecord[] = [
    samplePlate({ widthId: 'desktop', level: 'sketch', variantId: 'v1' }),
    samplePlate({ widthId: 'desktop', level: 'sketch', variantId: 'v2' }),
    samplePlate({ widthId: 'desktop', level: 'midnight', variantId: 'v1' }),
    samplePlate({ widthId: 'desktop', level: 'midnight', variantId: 'v2' }),
    samplePlate({ widthId: 'phone', level: 'sketch', variantId: 'v1' }),
    samplePlate({ widthId: 'phone', level: 'sketch', variantId: 'v2' }),
    samplePlate({ widthId: 'phone', level: 'midnight', variantId: 'v1' }),
    samplePlate({ widthId: 'phone', level: 'midnight', variantId: 'v2' }),
  ];

  const sheets = paginatePlates(plates, 2, 2);
  // Desktop puts both levels in a 2×2 sheet (1 sheet); phone scopes by level (2 sheets)
  assert.equal(sheets.length, 3);
  assert.equal(sheets[0]!.geometry.columns, 2);
  assert.equal(sheets[0]!.geometry.rows, 2);
  assert.equal(sheets[1]!.levelScope, 'sketch');
  assert.equal(sheets[2]!.levelScope, 'midnight');
});

test('renderCompendiumHtml includes required plate metadata and no-op weight notice', () => {
  const plates = [samplePlate({ level: 'sketch' }), samplePlate({ level: 'midnight' })];
  const sheets = paginatePlates(plates, 1, 2);
  const html = renderCompendiumHtml({
    title: 'Samples Compendium',
    variants: [SAMPLE_VARIANT],
    levels: ['sketch', 'midnight'],
    widths: ['desktop'],
    weights: ['default'],
    sheets,
    failures: [],
  });

  assert.match(html, /@page\s*\{\s*size:\s*A4 portrait;/);
  assert.match(html, /kanban \/ default · sketch/);
  assert.match(html, /git:origin\/main · 0\.21\.0 \(12345678\)/);
  assert.match(html, /weight: no-op/);
  assert.match(html, /data-weight-noop="true"/);
});

test('CLI arg parsing accepts git, npm and path variants with optional labels', () => {
  assert.deepEqual(parseVariantArg('main=git:origin/main', 0), {
    id: 'v1-main',
    label: 'main',
    designSystem: 'git:origin/main',
  });
  assert.deepEqual(parseVariantArg('npm:0.21.0', 1), {
    id: 'v2-npm_0.21.0',
    label: 'npm:0.21.0',
    designSystem: 'npm:0.21.0',
  });
  assert.deepEqual(parseVariantArg('local=path:../design-system', 2), {
    id: 'v3-local',
    label: 'local',
    designSystem: 'path:../design-system',
  });
  assert.throws(() => parseVariantArg('invalid-source', 0), /expected git:<ref>/);

  const opts = parseCompendiumArgs(
    ['--variant', 'git:origin/main', '--variant', 'npm:0.21.0', '--widths', 'phone', '--weights', 'strong,quiet'],
    '/repo',
  );
  assert.equal(opts.variants.length, 2);
  assert.deepEqual(opts.widths, ['phone']);
  assert.deepEqual(opts.weights, ['strong', 'quiet']);
});
