/**
 * Generates `compendium/index.html`: an A4 print-ready HTML document containing
 * a cover/index sheet followed by paginated plate sheets.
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
  type PlateRecord,
  type PlateSheet,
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

function renderCoverSheet(doc: CompendiumDocInput, totalPages: number): string {
  const anyWeightSupported = doc.variants.some((v) => v.weightSupported);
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

  const tocRows = [...sampleFirstPage.entries()]
    .map(
      ([slug, info]) => `<a class="toc-row" href="#sheet-${info.firstPage}">
        <span><strong>${escapeHtml(slug)}</strong> · ${escapeHtml(info.title)} (${info.paths.size} paths)</span>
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

  return `<section class="sheet" id="sheet-1" data-sheet="1" data-cover="true">
    <header class="sheet-head">
      <span class="kicker kicker-strong">Samples Compendium</span>
      <span class="kicker">A4 · ${doc.variants.length > 1 ? `Side-by-side (${doc.variants.length} sources)` : 'Single source'}</span>
    </header>
    <div class="sheet-body">
      <h1 class="cover-title">${escapeHtml(doc.title)}</h1>
      <p class="cover-lede">
        Whole product pages built on <code>@rtkelly-labs/design-system</code>, captured across every reachable
        application path, theme level and viewport width.
      </p>

      <div>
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
      <span class="kicker">rtkelly-labs/design-system-samples</span>
      <span class="kicker">01 / ${String(totalPages).padStart(2, '0')}</span>
    </footer>
  </section>`;
}

function renderPlate(plate: PlateRecord, variant: VariantMetadata, cellHeightMm: number, imageMaxHeightMm: number): string {
  const sourceLine = `${variant.designSystemSource} · ${variant.designSystemVersion} (${formatCommit(variant.designSystemSha, variant.designSystemDirty)})`;
  const weightText = formatWeightLabel(plate.weight, plate.weightNoOp);
  const widthText = `${plate.widthId} ${plate.viewportWidth}×${plate.viewportHeight}`;

  const body = plate.imagePath
    ? `<img src="${escapeHtml(plate.imagePath)}" alt="${escapeHtml(`${plate.sampleTitle} — ${plate.pathLabel} (${plate.level}, ${plate.widthId}, ${variant.label})`)}" style="max-height:${imageMaxHeightMm.toFixed(2)}mm" />`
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
      return renderPlate(p, variant, geometry.cellHeightMm, geometry.imageMaxHeightMm);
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

export function renderCompendiumHtml(doc: CompendiumDocInput): string {
  const totalPages = 1 + doc.sheets.length;
  const variantsById = new Map(doc.variants.map((v) => [v.id, v]));

  const cover = renderCoverSheet(doc, totalPages);
  const bodySheets = doc.sheets.map((s) => renderPlateSheet(s, variantsById, totalPages)).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(doc.title)}</title>
  <style>${buildStyles()}</style>
</head>
<body>
${cover}
${bodySheets}
</body>
</html>
`;
}
