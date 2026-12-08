/**
 * Generates `compendium/detail.html` and `compendium/summary.html`: A4 print-ready
 * HTML documents containing a cover/index sheet followed by paginated plate sheets.
 */

import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  PLATE_GAP_MM,
  SHEET_FOOTER_MM,
  SHEET_HEADER_MM,
  SHEET_INNER_PAD_Y_MM,
  SHEET_PADDING_BOTTOM_MM,
  SHEET_PADDING_TOP_MM,
  SHEET_PADDING_X_MM,
  WIDTH_PRESETS,
  type AlignmentSummary,
  type PlateFacts,
  type PlateRecord,
  type PlateSheet,
  type SummarySheet,
  type VariantMetadata,
  type WeightValue,
  type WidthPresetId,
} from './layout.ts';

export interface CompendiumDocInput {
  title: string;
  variants: readonly VariantMetadata[];
  levels: readonly string[];
  widths: readonly WidthPresetId[];
  weights: readonly WeightValue[];
  sheets: readonly PlateSheet[];
  failures: readonly PlateRecord[];
}

export interface SummaryCompendiumDocInput {
  title: string;
  variants: readonly VariantMetadata[];
  levels: readonly string[];
  widths: readonly WidthPresetId[];
  weights: readonly WeightValue[];
  sheets: readonly SummarySheet[];
  failures: readonly PlateRecord[];
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatCommit(sha: string | null, dirty: boolean): string {
  if (!sha) return dirty ? 'dirty' : 'release';
  return `${sha.slice(0, 8)}${dirty ? ' (dirty)' : ''}`;
}

function formatWeightLabel(weight: WeightValue, noOp: boolean): string {
  if (noOp) return weight === 'default' ? 'weight: no-op' : `weight: ${weight} (no-op)`;
  return `weight: ${weight}`;
}

function formatFactsBar(facts: PlateFacts | undefined): string {
  if (!facts) return 'facts: unavailable';
  return `strong: ${facts.strongElements} · framed: ${facts.framedElements} · shadow: ${facts.offsetShadowElements} · uppercase: ${facts.uppercaseLabels}`;
}

function formatAlignmentBar(alignment: AlignmentSummary | undefined): string {
  if (!alignment) return 'align: n/a';
  if (alignment.rowCount === 0) return 'align: 0 rows';
  const worst = alignment.worstRows[0];
  const worstSel = worst ? ` · worst: ${worst.selector}` : '';
  return `align: ${alignment.misalignedRowCount}/${alignment.rowCount} rows >1px (max Δh ${alignment.maxHeightSpreadPx}px · Δy ${alignment.maxCenterSpreadPx}px)${worstSel}`;
}

function buildStyles(): string {
  return `
@page {
  size: A4 portrait;
  margin: 0;
}
* {
  box-sizing: border-box;
}
html, body {
  margin: 0;
  padding: 0;
  background: #e9e9e6;
  color: #141413;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sheet {
  width: ${A4_WIDTH_MM}mm;
  height: ${A4_HEIGHT_MM}mm;
  margin: 6mm auto;
  padding: ${SHEET_PADDING_TOP_MM}mm ${SHEET_PADDING_X_MM}mm ${SHEET_PADDING_BOTTOM_MM}mm;
  background: #ffffff;
  color: #141413;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
  break-after: page;
  page-break-after: always;
}
.sheet:last-of-type {
  break-after: auto;
  page-break-after: auto;
}
@media print {
  html, body {
    background: #ffffff;
  }
  .sheet {
    margin: 0;
    box-shadow: none;
  }
}
.sheet-head {
  height: ${SHEET_HEADER_MM}mm;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4mm;
  border-bottom: 1.5pt solid #141413;
  padding-bottom: 1.5mm;
  flex-shrink: 0;
}
.sheet-foot {
  height: ${SHEET_FOOTER_MM}mm;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4mm;
  border-top: 1pt solid #141413;
  padding-top: 1.5mm;
  flex-shrink: 0;
}
.kicker {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 7.5pt;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #555550;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.kicker-strong {
  color: #141413;
}
.sheet-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: ${SHEET_INNER_PAD_Y_MM}mm 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.plate-grid {
  display: grid;
  gap: ${PLATE_GAP_MM}mm;
  width: 100%;
  height: 100%;
  align-content: start;
}
.plate {
  border: 1pt solid #141413;
  background: #fafaf8;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
  min-height: 0;
}
.plate-head {
  padding: 1.5mm 2.2mm;
  border-bottom: 0.75pt solid #c8c8c2;
  background: #f2f2ee;
  display: flex;
  flex-direction: column;
  gap: 0.6mm;
  flex-shrink: 0;
}
.plate-head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 2mm;
  min-width: 0;
}
.plate-title {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 7.5pt;
  font-weight: 700;
  color: #141413;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.plate-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 6.5pt;
  color: #555550;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.plate-frame {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1mm;
  background: #e6e6e1;
  overflow: hidden;
}
.plate-frame img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border: 0.5pt solid #b8b8b0;
  background: #ffffff;
}
.plate-foot {
  padding: 0.8mm 2.2mm;
  border-top: 0.75pt solid #c8c8c2;
  background: #f5f5f1;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 6pt;
  line-height: 1.3;
  color: #3a3a36;
  display: flex;
  flex-direction: column;
  gap: 0.3mm;
  flex-shrink: 0;
}
.plate-foot-line {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.plate-foot-warn {
  color: #991b1b;
}
.summary-rows {
  display: flex;
  flex-direction: column;
  gap: ${PLATE_GAP_MM}mm;
  width: 100%;
  height: 100%;
}
.summary-row-grid {
  display: grid;
  gap: ${PLATE_GAP_MM}mm;
  width: 100%;
}
.plate-error {
  padding: 4mm;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 7.5pt;
  color: #9b1c1c;
  background: #fef2f2;
  border: 1pt solid #9b1c1c;
  max-width: 100%;
  word-break: break-word;
}
.cover-title {
  font-size: 24pt;
  font-weight: 800;
  letter-spacing: -0.02em;
  margin: 2mm 0 1.5mm;
}
.cover-lede {
  font-size: 9.5pt;
  color: #444440;
  margin: 0 0 5mm;
  line-height: 1.45;
}
.cover-section {
  margin-top: 4mm;
}
.cover-section h2 {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 8pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  margin: 0 0 2mm;
  padding-bottom: 1mm;
  border-bottom: 1pt solid #141413;
}
table.meta-table {
  width: 100%;
  border-collapse: collapse;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 7.5pt;
}
table.meta-table th,
table.meta-table td {
  text-align: left;
  padding: 1.2mm 1.8mm;
  border-bottom: 0.5pt solid #d4d4ce;
  vertical-align: top;
}
table.meta-table th {
  font-weight: 700;
  color: #555550;
  text-transform: uppercase;
  font-size: 6.8pt;
  letter-spacing: 0.08em;
}
.toc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.2mm 6mm;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 7.2pt;
}
.toc-row {
  display: flex;
  justify-content: space-between;
  gap: 2mm;
  border-bottom: 0.5pt dotted #c8c8c2;
  padding: 0.6mm 0;
  text-decoration: none;
  color: #141413;
}
.toc-row:hover {
  text-decoration: underline;
}
.pill {
  display: inline-block;
  padding: 0.3mm 1.4mm;
  border: 0.75pt solid #141413;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 6.8pt;
  font-weight: 700;
  text-transform: uppercase;
  margin-right: 1.5mm;
}
.pill-muted {
  border-color: #777770;
  color: #555550;
}
.notice {
  margin-top: 2.5mm;
  padding: 2mm 2.5mm;
  border-left: 2.5pt solid #555550;
  background: #f5f5f0;
  font-size: 8pt;
  line-height: 1.4;
}
`;
}

interface CoverSheetInput {
  edition: 'summary' | 'detail';
  title: string;
  lede: string;
  variants: readonly VariantMetadata[];
  levels: readonly string[];
  widths: readonly WidthPresetId[];
  weights: readonly WeightValue[];
  toc: ReadonlyArray<{ slug: string; title: string; firstPage: number; pathCount: number }>;
  failures: readonly PlateRecord[];
}

function renderCoverSheet(doc: CoverSheetInput, totalPages: number): string {
  const anyWeightSupported = doc.variants.some((v) => v.weightSupported);

  const variantRows = doc.variants
    .map(
      (v) => `<tr>
        <td><strong>${escapeHtml(v.label)}</strong></td>
        <td>${escapeHtml(v.designSystemSource)}</td>
        <td>${escapeHtml(v.designSystemVersion)}</td>
        <td>${escapeHtml(formatCommit(v.designSystemSha, v.designSystemDirty))}</td>
        <td>${escapeHtml(formatCommit(v.samplesSha, v.samplesDirty))}</td>
        <td>${v.weightSupported ? 'supported' : 'no-op (not in CSS)'}</td>
      </tr>`,
    )
    .join('\n');

  const tocRows = doc.toc
    .map(
      (info) => `<a class="toc-row" href="#sheet-${info.firstPage}">
        <span><strong>${escapeHtml(info.slug)}</strong> · ${escapeHtml(info.title)}${doc.edition === 'detail' ? ` (${info.pathCount} paths)` : ''}</span>
        <span>p.${String(info.firstPage).padStart(2, '0')}</span>
      </a>`,
    )
    .join('\n');

  const weightNote = anyWeightSupported
    ? `Weight axis active (${doc.weights.join(', ')}). Sources without <code>data-weight</code> rules are labelled as no-op on their plates.`
    : `Weight axis is a <strong>no-op</strong> for all sources in this run: none of the built stylesheets declare <code>data-weight</code> rules yet (design-system PR #509). Each plate is labelled accordingly.`;

  const failureNote =
    doc.failures.length > 0
      ? `<div class="cover-section">
          <h2>Unreachable paths (${doc.failures.length})</h2>
          <table class="meta-table">
            <thead><tr><th>Variant</th><th>Sample / Path</th><th>Axis</th><th>Reason</th></tr></thead>
            <tbody>
              ${doc.failures
                .slice(0, 12)
                .map(
                  (f) => `<tr>
                    <td>${escapeHtml(f.variantId)}</td>
                    <td>${escapeHtml(f.sample)} / ${escapeHtml(f.pathId)}</td>
                    <td>${escapeHtml(f.level)} · ${escapeHtml(f.widthId)}</td>
                    <td>${escapeHtml(f.error ?? 'capture failed')}</td>
                  </tr>`,
                )
                .join('\n')}
            </tbody>
          </table>
        </div>`
      : '';

  const editionLabel = doc.edition === 'summary' ? 'Summary Edition' : 'Detail Edition';

  return `<section class="sheet" id="sheet-1" data-sheet="1" data-cover="true" data-edition="${doc.edition}">
    <header class="sheet-head">
      <span class="kicker kicker-strong">Samples Compendium · ${editionLabel}</span>
      <span class="kicker">A4 · ${doc.variants.length > 1 ? `Side-by-side (${doc.variants.length} sources)` : 'Single source'}</span>
    </header>
    <div class="sheet-body">
      <h1 class="cover-title">${escapeHtml(doc.title)}</h1>
      <p class="cover-lede">${doc.lede}</p>

      <div>
        <span class="pill">Edition: ${doc.edition}</span>
        <span class="pill">Levels: ${escapeHtml(doc.levels.join(', '))}</span>
        <span class="pill">Widths: ${escapeHtml(doc.widths.map((w) => `${w} (${WIDTH_PRESETS[w].width}px)`).join(', '))}</span>
        <span class="pill ${anyWeightSupported ? '' : 'pill-muted'}">Weights: ${escapeHtml(doc.weights.join(', '))}${anyWeightSupported ? '' : ' (no-op)'}</span>
        <span class="pill">Sheets: ${totalPages}</span>
      </div>

      <div class="notice">${weightNote}</div>

      <div class="cover-section">
        <h2>Design-system sources</h2>
        <table class="meta-table">
          <thead>
            <tr>
              <th>Variant</th>
              <th>Source</th>
              <th>Version</th>
              <th>DS commit</th>
              <th>Samples commit</th>
              <th>data-weight</th>
            </tr>
          </thead>
          <tbody>
            ${variantRows}
          </tbody>
        </table>
      </div>

      <div class="cover-section">
        <h2>Samples index</h2>
        <div class="toc-grid">
          ${tocRows}
        </div>
      </div>

      ${failureNote}
    </div>
    <footer class="sheet-foot">
      <span class="kicker">rtkelly-labs/design-system · apps/samples · ${editionLabel}</span>
      <span class="kicker">01 / ${String(totalPages).padStart(2, '0')}</span>
    </footer>
  </section>`;
}

function renderPlate(
  plate: PlateRecord,
  variant: VariantMetadata,
  cellHeightMm: number,
  imageMaxHeightMm: number,
  useSummaryImage = false,
): string {
  const sourceLine = `${variant.designSystemSource} · ${variant.designSystemVersion} (${formatCommit(variant.designSystemSha, variant.designSystemDirty)})`;
  const weightText = formatWeightLabel(plate.weight, plate.weightNoOp);
  const widthText = `${plate.widthId} ${plate.viewportWidth}×${plate.viewportHeight}`;
  const imgSrc = useSummaryImage ? (plate.summaryImagePath ?? plate.imagePath) : (plate.imagePath ?? plate.summaryImagePath);

  const body = imgSrc
    ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(`${plate.sampleTitle} — ${plate.pathLabel} (${plate.level}, ${plate.widthId}, ${variant.label})`)}" style="max-height:${imageMaxHeightMm.toFixed(2)}mm" />`
    : `<div class="plate-error">Capture failed: ${escapeHtml(plate.error ?? 'unknown error')}</div>`;

  return `<article
    class="plate"
    style="height:${cellHeightMm.toFixed(2)}mm"
    data-variant="${escapeHtml(plate.variantId)}"
    data-sample="${escapeHtml(plate.sample)}"
    data-path="${escapeHtml(plate.pathId)}"
    data-level="${escapeHtml(plate.level)}"
    data-width="${escapeHtml(plate.widthId)}"
    data-weight="${escapeHtml(plate.weight)}"
    data-weight-noop="${plate.weightNoOp ? 'true' : 'false'}"
  >
    <div class="plate-head">
      <div class="plate-head-row">
        <span class="plate-title">${escapeHtml(plate.sample)} / ${escapeHtml(plate.pathId)} · ${escapeHtml(plate.level)}</span>
        <span class="plate-meta">${escapeHtml(widthText)} · ${escapeHtml(weightText)}</span>
      </div>
      <div class="plate-head-row">
        <span class="plate-meta">${escapeHtml(variant.label)}</span>
        <span class="plate-meta">${escapeHtml(sourceLine)}</span>
      </div>
    </div>
    <div class="plate-frame">${body}</div>
    <div class="plate-foot">
      <div class="plate-foot-line">${escapeHtml(formatFactsBar(plate.facts))}</div>
      <div class="plate-foot-line${plate.alignment && plate.alignment.misalignedRowCount > 0 ? ' plate-foot-warn' : ''}">${escapeHtml(formatAlignmentBar(plate.alignment))}</div>
    </div>
  </article>`;
}

function renderPlateSheet(sheet: PlateSheet, variantsById: ReadonlyMap<string, VariantMetadata>, totalPages: number): string {
  const { geometry } = sheet;
  const preset = WIDTH_PRESETS[sheet.widthId];
  const scope = [
    `${sheet.widthId} (${preset.width}px)`,
    sheet.levelScope ? sheet.levelScope : null,
    sheet.weight !== 'default' ? `weight:${sheet.weight}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const gridStyle = `grid-template-columns: repeat(${geometry.columns}, minmax(0, 1fr));`;
  const platesHtml = sheet.plates
    .map((p) => {
      const variant = variantsById.get(p.variantId)!;
      return renderPlate(p, variant, geometry.cellHeightMm, geometry.imageMaxHeightMm, false);
    })
    .join('\n');

  const firstVariant = variantsById.get(sheet.plates[0]!.variantId)!;
  const footLeft =
    variantsById.size === 1
      ? `${firstVariant.designSystemSource} · ${formatCommit(firstVariant.designSystemSha, firstVariant.designSystemDirty)}`
      : `${variantsById.size} variants side by side`;

  return `<section
    class="sheet"
    id="sheet-${sheet.pageNumber}"
    data-sheet="${sheet.pageNumber}"
    data-edition="detail"
    data-sample="${escapeHtml(sheet.sample)}"
    data-path="${escapeHtml(sheet.pathId)}"
    data-width="${escapeHtml(sheet.widthId)}"
  >
    <header class="sheet-head">
      <span class="kicker kicker-strong">${escapeHtml(sheet.sampleTitle)} · ${escapeHtml(sheet.pathLabel)}</span>
      <span class="kicker">${escapeHtml(scope)}</span>
    </header>
    <div class="sheet-body">
      <div class="plate-grid" style="${gridStyle}">
        ${platesHtml}
      </div>
    </div>
    <footer class="sheet-foot">
      <span class="kicker">${escapeHtml(footLeft)}</span>
      <span class="kicker">${String(sheet.pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</span>
    </footer>
  </section>`;
}

function renderSummarySheet(sheet: SummarySheet, variantsById: ReadonlyMap<string, VariantMetadata>, totalPages: number): string {
  const widthLabels = [...new Set(sheet.rows.map((r) => `${r.widthId} (${WIDTH_PRESETS[r.widthId].width}px)`))];
  const scope = [
    ...widthLabels,
    sheet.weightScope ? `weight:${sheet.weightScope}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const rowsHtml = sheet.rows
    .map((row) => {
      const gridStyle = `grid-template-columns: repeat(${row.geometry.columns}, minmax(0, 1fr));`;
      const platesHtml = row.plates
        .map((p) => {
          const variant = variantsById.get(p.variantId)!;
          return renderPlate(p, variant, row.geometry.cellHeightMm, row.geometry.imageMaxHeightMm, true);
        })
        .join('\n');
      return `<div class="summary-row-grid" style="${gridStyle}" data-row-width="${escapeHtml(row.widthId)}">
        ${platesHtml}
      </div>`;
    })
    .join('\n');

  const firstPlate = sheet.rows[0]!.plates[0]!;
  const firstVariant = variantsById.get(firstPlate.variantId)!;
  const footLeft =
    variantsById.size === 1
      ? `${firstVariant.designSystemSource} · ${formatCommit(firstVariant.designSystemSha, firstVariant.designSystemDirty)}`
      : `${variantsById.size} variants side by side`;

  return `<section
    class="sheet"
    id="sheet-${sheet.pageNumber}"
    data-sheet="${sheet.pageNumber}"
    data-edition="summary"
    data-sample="${escapeHtml(sheet.sample)}"
    data-path="${escapeHtml(sheet.pathId)}"
  >
    <header class="sheet-head">
      <span class="kicker kicker-strong">${escapeHtml(sheet.sampleTitle)} · ${escapeHtml(sheet.pathLabel)}</span>
      <span class="kicker">${escapeHtml(scope)}</span>
    </header>
    <div class="sheet-body">
      <div class="summary-rows">
        ${rowsHtml}
      </div>
    </div>
    <footer class="sheet-foot">
      <span class="kicker">${escapeHtml(footLeft)}</span>
      <span class="kicker">${String(sheet.pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</span>
    </footer>
  </section>`;
}

function wrapHtmlDocument(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>${buildStyles()}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

export function renderCompendiumHtml(doc: CompendiumDocInput): string {
  const totalPages = 1 + doc.sheets.length;
  const variantsById = new Map(doc.variants.map((v) => [v.id, v]));

  const sampleFirstPage = new Map<string, { title: string; firstPage: number; paths: Set<string> }>();
  for (const sheet of doc.sheets) {
    const existing = sampleFirstPage.get(sheet.sample);
    if (!existing) {
      sampleFirstPage.set(sheet.sample, {
        title: sheet.sampleTitle,
        firstPage: sheet.pageNumber,
        paths: new Set([sheet.pathId]),
      });
    } else {
      existing.paths.add(sheet.pathId);
    }
  }

  const toc = [...sampleFirstPage.entries()].map(([slug, info]) => ({
    slug,
    title: info.title,
    firstPage: info.firstPage,
    pathCount: info.paths.size,
  }));

  const cover = renderCoverSheet(
    {
      edition: 'detail',
      title: doc.title,
      lede: 'Full-resolution detail edition of whole product pages built on <code>@rtkelly-labs/design-system</code>, across every reachable application path, theme level and viewport width, with DOM visual-weight facts under each plate.',
      variants: doc.variants,
      levels: doc.levels,
      widths: doc.widths,
      weights: doc.weights,
      toc,
      failures: doc.failures,
    },
    totalPages,
  );
  const bodySheets = doc.sheets.map((s) => renderPlateSheet(s, variantsById, totalPages)).join('\n');

  return wrapHtmlDocument(doc.title, `${cover}\n${bodySheets}`);
}

export function renderSummaryCompendiumHtml(doc: SummaryCompendiumDocInput): string {
  const totalPages = 1 + doc.sheets.length;
  const variantsById = new Map(doc.variants.map((v) => [v.id, v]));

  const sampleFirstPage = new Map<string, { title: string; firstPage: number }>();
  for (const sheet of doc.sheets) {
    if (!sampleFirstPage.has(sheet.sample)) {
      sampleFirstPage.set(sheet.sample, {
        title: sheet.sampleTitle,
        firstPage: sheet.pageNumber,
      });
    }
  }

  const toc = [...sampleFirstPage.entries()].map(([slug, info]) => ({
    slug,
    title: info.title,
    firstPage: info.firstPage,
    pathCount: 1,
  }));

  const summaryWidths = [...new Set(doc.sheets.flatMap((s) => s.rows.map((r) => r.widthId)))];

  const cover = renderCoverSheet(
    {
      edition: 'summary',
      title: doc.title,
      lede: 'Compact overview of each sample’s default path built on <code>@rtkelly-labs/design-system</code>, designed for fast visual review alongside <code>summary.json</code> DOM visual-weight facts.',
      variants: doc.variants,
      levels: doc.levels,
      widths: summaryWidths.length > 0 ? summaryWidths : doc.widths,
      weights: doc.weights,
      toc,
      failures: doc.failures,
    },
    totalPages,
  );
  const bodySheets = doc.sheets.map((s) => renderSummarySheet(s, variantsById, totalPages)).join('\n');

  return wrapHtmlDocument(doc.title, `${cover}\n${bodySheets}`);
}
