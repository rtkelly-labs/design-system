import assert from 'node:assert/strict';
import test from 'node:test';
import { inlineStyles, renderCompendiumHtml, renderSummaryCompendiumHtml } from './html.ts';
import {
  CONTENT_HEIGHT_MM,
  CONTENT_WIDTH_MM,
  MIN_SUMMARY_PHONE_HEIGHT_MM,
  WIDTH_PRESETS,
  buildSummaryJson,
  computeGridGeometry,
  computeSummaryRowGeometry,
  paginatePlates,
  paginateSummaryPlates,
  type AlignmentSummary,
  type PlateFacts,
  type PlateRecord,
  type VariantMetadata,
} from './layout.ts';
import { parseCompendiumArgs, parseVariantArg } from './run.ts';

const SAMPLE_FACTS: PlateFacts = {
  strongElements: 12,
  framedElements: 18,
  offsetShadowElements: 6,
  uppercaseLabels: 14,
};

const SAMPLE_ALIGNMENT: AlignmentSummary = {
  rowCount: 3,
  misalignedRowCount: 1,
  maxHeightSpreadPx: 4,
  maxCenterSpreadPx: 2,
  worstRows: [
    {
      selector: 'div[data-slot="filter-bar"]',
      rect: { x: 24, y: 120, width: 640, height: 40 },
      heightSpreadPx: 4,
      centerSpreadPx: 2,
      items: [
        { selector: 'input[data-slot="input"]', label: 'input[input] "Search"', heightPx: 36, centerYPx: 138 },
        { selector: 'button[data-slot="button"]', label: 'button[button] "Filter"', heightPx: 40, centerYPx: 140 },
      ],
    },
  ],
};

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
    summaryImagePath: 'plates-summary/sample.jpg',
    facts: SAMPLE_FACTS,
    alignment: SAMPLE_ALIGNMENT,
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

test('renderCompendiumHtml includes required plate metadata and no-op weight notice', async () => {
  const plates = [samplePlate({ level: 'sketch' }), samplePlate({ level: 'midnight' })];
  const sheets = paginatePlates(plates, 1, 2);
  const html = await inlineStyles(renderCompendiumHtml({
    title: 'Samples Compendium',
    variants: [SAMPLE_VARIANT],
    levels: ['sketch', 'midnight'],
    widths: ['desktop'],
    weights: ['default'],
    sheets,
    failures: [],
  }));

  assert.match(html, /@page\s*\{\s*size:\s*A4 portrait;/);
  // The utilities the markup uses are compiled in, the print variant included.
  assert.match(html, /\.w-\\\[210mm\\\]\s*\{\s*width:\s*210mm;/);
  assert.match(html, /@media print\s*\{\s*\.print\\:m-0\s*\{\s*margin:\s*0px;/);
  assert.match(html, /kanban \/ default · sketch/);
  assert.match(html, /git:origin\/main · 0\.21\.0 \(12345678\)/);
  assert.match(html, /weight: no-op/);
  assert.match(html, /data-weight-noop="true"/);
  assert.match(html, /strong: 12 · framed: 18 · shadow: 6 · uppercase: 14/);
});

test('paginateSummaryPlates keeps one A4 page per sample within printable bounds', () => {
  // Single weight with desktop + phone: both rows fit on 1 page per sample.
  const singleWeightPlates: PlateRecord[] = [
    samplePlate({ sample: 'kanban', pathId: 'default', widthId: 'desktop', level: 'sketch' }),
    samplePlate({ sample: 'kanban', pathId: 'default', widthId: 'desktop', level: 'midnight' }),
    samplePlate({ sample: 'kanban', pathId: 'default', widthId: 'phone', level: 'sketch' }),
    samplePlate({ sample: 'kanban', pathId: 'default', widthId: 'phone', level: 'midnight' }),
    // Non-default path must be excluded from summary.
    samplePlate({ sample: 'kanban', pathId: 'drawer-open', widthId: 'desktop', level: 'sketch' }),
  ];

  const singleSheets = paginateSummaryPlates(singleWeightPlates, 1, 2);
  assert.equal(singleSheets.length, 1);
  assert.equal(singleSheets[0]!.rows.length, 2);
  assert.equal(singleSheets[0]!.rows[0]!.widthId, 'desktop');
  assert.equal(singleSheets[0]!.rows[1]!.widthId, 'phone');
  assert.ok(singleSheets[0]!.rows[1]!.geometry.cellHeightMm >= MIN_SUMMARY_PHONE_HEIGHT_MM);
  assert.ok(singleSheets[0]!.totalWidthMm <= CONTENT_WIDTH_MM + 1e-6);
  assert.ok(singleSheets[0]!.totalHeightMm <= CONTENT_HEIGHT_MM + 1e-6);

  // Two weights (strong + quiet): desktop rows only, still 1 page per sample.
  const dualWeightPlates: PlateRecord[] = [
    samplePlate({ weight: 'strong', weightNoOp: false, widthId: 'desktop', level: 'sketch' }),
    samplePlate({ weight: 'strong', weightNoOp: false, widthId: 'desktop', level: 'midnight' }),
    samplePlate({ weight: 'quiet', weightNoOp: false, widthId: 'desktop', level: 'sketch' }),
    samplePlate({ weight: 'quiet', weightNoOp: false, widthId: 'desktop', level: 'midnight' }),
    samplePlate({ weight: 'strong', weightNoOp: false, widthId: 'phone', level: 'sketch' }),
    samplePlate({ weight: 'quiet', weightNoOp: false, widthId: 'phone', level: 'sketch' }),
  ];

  const dualSheets = paginateSummaryPlates(dualWeightPlates, 1, 2);
  assert.equal(dualSheets.length, 1);
  assert.equal(dualSheets[0]!.rows.length, 2);
  assert.equal(dualSheets[0]!.rows[0]!.widthId, 'desktop');
  assert.equal(dualSheets[0]!.rows[1]!.widthId, 'desktop');
  assert.equal(dualSheets[0]!.rows[0]!.weight, 'strong');
  assert.equal(dualSheets[0]!.rows[1]!.weight, 'quiet');
  assert.ok(dualSheets[0]!.totalHeightMm <= CONTENT_HEIGHT_MM + 1e-6);
});

test('paginateSummaryPlates puts variants side by side at desktop width in comparison mode', () => {
  const plates: PlateRecord[] = [
    samplePlate({ variantId: 'v1', widthId: 'desktop', level: 'sketch' }),
    samplePlate({ variantId: 'v2', widthId: 'desktop', level: 'sketch' }),
    samplePlate({ variantId: 'v1', widthId: 'desktop', level: 'midnight' }),
    samplePlate({ variantId: 'v2', widthId: 'desktop', level: 'midnight' }),
    samplePlate({ variantId: 'v1', widthId: 'phone', level: 'sketch' }),
    samplePlate({ variantId: 'v2', widthId: 'phone', level: 'sketch' }),
  ];

  const sheets = paginateSummaryPlates(plates, 2, 2);
  assert.equal(sheets.length, 1);
  assert.equal(sheets[0]!.rows.length, 2);
  assert.equal(sheets[0]!.rows[0]!.level, 'sketch');
  assert.equal(sheets[0]!.rows[0]!.geometry.columns, 2);
  assert.deepEqual(
    sheets[0]!.rows[0]!.plates.map((p) => p.variantId),
    ['v1', 'v2'],
  );
  assert.equal(sheets[0]!.rows[1]!.level, 'midnight');
  assert.ok(sheets[0]!.totalWidthMm <= CONTENT_WIDTH_MM + 1e-6);
  assert.ok(sheets[0]!.totalHeightMm <= CONTENT_HEIGHT_MM + 1e-6);

  const rowGeom = computeSummaryRowGeometry(2, CONTENT_HEIGHT_MM, 1280, 800);
  assert.ok(rowGeom.totalWidthMm <= CONTENT_WIDTH_MM + 1e-6);
  assert.ok(Math.abs(rowGeom.renderedWidthMm / rowGeom.renderedHeightMm - 1280 / 800) < 1e-6);
});

test('buildSummaryJson and renderSummaryCompendiumHtml emit expected agent JSON shape and HTML', () => {
  const plates: PlateRecord[] = [
    samplePlate({ level: 'sketch', summaryImagePath: 'plates-summary/kanban-sketch.jpg' }),
    samplePlate({ level: 'midnight', summaryImagePath: 'plates-summary/kanban-midnight.jpg' }),
  ];
  const sheets = paginateSummaryPlates(plates, 1, 2);
  const json = buildSummaryJson(sheets, [SAMPLE_VARIANT]);

  assert.equal(json.schemaVersion, 1);
  assert.equal(json.edition, 'summary');
  assert.equal(json.samplesCount, 1);
  assert.equal(json.pageCount, 2);
  assert.equal(json.plates.length, 2);

  const first = json.plates[0]!;
  assert.equal(first.sample, 'kanban');
  assert.equal(first.path, 'default');
  assert.equal(first.level, 'sketch');
  assert.equal(first.width, 'desktop');
  assert.equal(first.imagePath, 'plates-summary/kanban-sketch.jpg');
  assert.deepEqual(first.designSystem, {
    source: 'git:origin/main',
    version: '0.21.0',
    commit: '1234567890abcdef',
    dirty: false,
  });
  assert.deepEqual(first.facts, SAMPLE_FACTS);
  assert.deepEqual(first.alignment, SAMPLE_ALIGNMENT);

  const html = renderSummaryCompendiumHtml({
    title: 'Samples Compendium — Summary',
    variants: [SAMPLE_VARIANT],
    levels: ['sketch', 'midnight'],
    widths: ['desktop'],
    weights: ['default'],
    sheets,
    failures: [],
  });
  assert.match(html, /data-edition="summary"/);
  assert.match(html, /plates-summary\/kanban-sketch\.jpg/);
  assert.match(html, /strong: 12 · framed: 18 · shadow: 6 · uppercase: 14/);
  assert.match(html, /align: 1\/3 rows &gt;1px \(max Δh 4px · Δy 2px\)/);
});

test('CLI arg parsing accepts local, git, npm and path variants with optional labels and --edition', () => {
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
  assert.deepEqual(parseVariantArg('head=local', 3), {
    id: 'v4-head',
    label: 'head',
    designSystem: 'local',
  });
  assert.throws(() => parseVariantArg('invalid-source', 0), /expected local, git:<ref>/);

  const defaults = parseCompendiumArgs([], '/repo');
  assert.equal(defaults.edition, 'both');

  const opts = parseCompendiumArgs(
    ['--edition', 'summary', '--variant', 'git:origin/main', '--variant', 'npm:0.21.0', '--widths', 'phone', '--weights', 'strong,quiet'],
    '/repo',
  );
  assert.equal(opts.edition, 'summary');
  assert.equal(opts.variants.length, 2);
  assert.deepEqual(opts.widths, ['phone']);
  assert.deepEqual(opts.weights, ['strong', 'quiet']);

  assert.throws(() => parseCompendiumArgs(['--edition', 'bogus'], '/repo'), /unknown edition/);
});
