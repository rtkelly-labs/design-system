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
import { tailwind, TAILWIND } from '../tailwind.ts';
import { VIEWER_MARKUP, VIEWER_SCRIPT } from './viewer.ts';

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

/**
 * The compendium's look, as Tailwind utilities on its markup (AGENTS.md,
 * "Styling is Tailwind only"). `inlineStyles` compiles exactly the classes a
 * document uses into it, so the HTML stays one self-contained file for the PDF.
 * Colours are the print palette's literal greys, not design-system roles: the
 * compendium is the paper around the samples and must not move when their
 * theme does. Per-plate heights and grid columns are computed per sheet and
 * stay inline `style` values.
 */
const MONO = 'font-[family-name:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace]';
const INK = 'text-[#141413]';
const MUTED = 'text-[#555550]';
const KICKER = `${MONO} truncate text-[7.5pt] font-bold tracking-[0.12em] uppercase`;
const PILL = `${MONO} mr-[1.5mm] inline-block border-[0.75pt] px-[1.4mm] py-[0.3mm] text-[6.8pt] font-bold uppercase`;
const CELL = 'border-b-[0.5pt] border-[#d4d4ce] px-[1.8mm] py-[1.2mm] text-left align-top';
const C = {
  html: `bg-[#e9e9e6] ${INK} font-[family-name:ui-sans-serif,-apple-system,BlinkMacSystemFont,Segoe_UI,Roboto,sans-serif] leading-[normal] [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:bg-white`,
  sheet: `mx-auto my-[6mm] flex h-[${A4_HEIGHT_MM}mm] w-[${A4_WIDTH_MM}mm] flex-col overflow-hidden bg-white ${INK} px-[${SHEET_PADDING_X_MM}mm] pt-[${SHEET_PADDING_TOP_MM}mm] pb-[${SHEET_PADDING_BOTTOM_MM}mm] shadow-[0_2px_10px_rgba(0,0,0,0.14)] break-after-page last-of-type:break-after-auto print:m-0 print:shadow-none`,
  sheetHead: `flex h-[${SHEET_HEADER_MM}mm] shrink-0 items-center justify-between gap-[4mm] border-b-[1.5pt] border-[#141413] pb-[1.5mm]`,
  sheetFoot: `flex h-[${SHEET_FOOTER_MM}mm] shrink-0 items-center justify-between gap-[4mm] border-t-[1pt] border-[#141413] pt-[1.5mm]`,
  kicker: `${KICKER} ${MUTED}`,
  kickerStrong: `${KICKER} ${INK}`,
  sheetBody: `flex min-h-0 flex-auto flex-col overflow-hidden py-[${SHEET_INNER_PAD_Y_MM}mm]`,
  plateGrid: `grid h-full w-full content-start gap-[${PLATE_GAP_MM}mm]`,
  plate: 'flex min-h-0 min-w-0 flex-col overflow-hidden border-[1pt] border-[#141413] bg-[#fafaf8]',
  plateHead: 'flex shrink-0 flex-col gap-[0.6mm] border-b-[0.75pt] border-[#c8c8c2] bg-[#f2f2ee] px-[2.2mm] py-[1.5mm]',
  plateHeadRow: 'flex min-w-0 items-baseline justify-between gap-[2mm]',
  plateTitle: `${MONO} truncate text-[7.5pt] font-bold ${INK}`,
  plateMeta: `${MONO} truncate text-[6.5pt] ${MUTED}`,
  plateFrame: 'flex min-h-0 flex-auto items-center justify-center overflow-hidden bg-[#e6e6e1] p-[1mm]',
  plateImage: 'block max-h-full max-w-full border-[0.5pt] border-[#b8b8b0] bg-white object-contain',
  plateFoot: `${MONO} flex shrink-0 flex-col gap-[0.3mm] border-t-[0.75pt] border-[#c8c8c2] bg-[#f5f5f1] px-[2.2mm] py-[0.8mm] text-[6pt] leading-[1.3] text-[#3a3a36]`,
  plateFootLine: 'truncate',
  plateFootWarn: 'truncate text-[#991b1b]',
  summaryRows: `flex h-full w-full flex-col gap-[${PLATE_GAP_MM}mm]`,
  summaryRowGrid: `grid w-full gap-[${PLATE_GAP_MM}mm]`,
  plateError: `${MONO} max-w-full border-[1pt] border-[#9b1c1c] bg-[#fef2f2] p-[4mm] text-[7.5pt] text-[#9b1c1c] [word-break:break-word]`,
  coverTitle: 'mx-0 mt-[2mm] mb-[1.5mm] text-[24pt] font-extrabold tracking-[-0.02em]',
  coverLede: 'mx-0 mt-0 mb-[5mm] text-[9.5pt] leading-[1.45] text-[#444440]',
  coverSection: 'mt-[4mm]',
  coverHeading: `${MONO} mx-0 mt-0 mb-[2mm] border-b-[1pt] border-[#141413] pb-[1mm] text-[8pt] font-bold tracking-[0.14em] uppercase`,
  metaTable: `${MONO} w-full border-collapse text-[7.5pt]`,
  th: `${CELL} text-[6.8pt] font-bold tracking-[0.08em] uppercase ${MUTED}`,
  td: CELL,
  tocGrid: `${MONO} grid grid-cols-2 gap-x-[6mm] gap-y-[1.2mm] text-[7.2pt]`,
  tocRow: `flex justify-between gap-[2mm] border-b-[0.5pt] border-dotted border-[#c8c8c2] py-[0.6mm] ${INK} no-underline hover:underline`,
  pill: `${PILL} border-[#141413]`,
  pillMuted: `${PILL} border-[#777770] ${MUTED}`,
  notice: 'mt-[2.5mm] border-l-[2.5pt] border-[#555550] bg-[#f5f5f0] px-[2.5mm] py-[2mm] text-[8pt] leading-[1.4]',
};

/**
 * The page box Tailwind has no utility for: A4 with no margin, which
 * `printCompendiumPdf` honours through `preferCSSPageSize`. The one rule in
 * this folder that is not a utility (allowlisted in `no-css.test.ts`).
 */
const PAGE_BOX = '@page { size: A4 portrait; margin: 0; }';

/**
 * Compiles the Tailwind for the classes `html` uses and inlines it into its
 * head, so the document needs nothing beside it to render or print.
 */
export async function inlineStyles(html: string): Promise<string> {
  const classes = [...html.matchAll(/\bclass="([^"]*)"/g)].map((m) => m[1]!);
  const css = await tailwind(`${TAILWIND}${PAGE_BOX}\n`, classes);
  return html.replace('</head>', () => `  <style>\n${css}</style>\n</head>`);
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
        <td class="${C.td}"><strong>${escapeHtml(v.label)}</strong></td>
        <td class="${C.td}">${escapeHtml(v.designSystemSource)}</td>
        <td class="${C.td}">${escapeHtml(v.designSystemVersion)}</td>
        <td class="${C.td}">${escapeHtml(formatCommit(v.designSystemSha, v.designSystemDirty))}</td>
        <td class="${C.td}">${escapeHtml(formatCommit(v.samplesSha, v.samplesDirty))}</td>
        <td class="${C.td}">${v.weightSupported ? 'supported' : 'no-op (not in CSS)'}</td>
      </tr>`,
    )
    .join('\n');

  const tocRows = doc.toc
    .map(
      (info) => `<a class="${C.tocRow}" href="#sheet-${info.firstPage}">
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
      ? `<div class="${C.coverSection}">
          <h2 class="${C.coverHeading}">Unreachable paths (${doc.failures.length})</h2>
          <table class="${C.metaTable}">
            <thead><tr><th class="${C.th}">Variant</th><th class="${C.th}">Sample / Path</th><th class="${C.th}">Axis</th><th class="${C.th}">Reason</th></tr></thead>
            <tbody>
              ${doc.failures
                .slice(0, 12)
                .map(
                  (f) => `<tr>
                    <td class="${C.td}">${escapeHtml(f.variantId)}</td>
                    <td class="${C.td}">${escapeHtml(f.sample)} / ${escapeHtml(f.pathId)}</td>
                    <td class="${C.td}">${escapeHtml(f.level)} · ${escapeHtml(f.widthId)}</td>
                    <td class="${C.td}">${escapeHtml(f.error ?? 'capture failed')}</td>
                  </tr>`,
                )
                .join('\n')}
            </tbody>
          </table>
        </div>`
      : '';

  const editionLabel = doc.edition === 'summary' ? 'Summary Edition' : 'Detail Edition';

  return `<section class="${C.sheet}" id="sheet-1" data-sheet="1" data-cover="true" data-edition="${doc.edition}">
    <header class="${C.sheetHead}">
      <span class="${C.kickerStrong}">Samples Compendium · ${editionLabel}</span>
      <span class="${C.kicker}">A4 · ${doc.variants.length > 1 ? `Side-by-side (${doc.variants.length} sources)` : 'Single source'}</span>
    </header>
    <div class="${C.sheetBody}">
      <h1 class="${C.coverTitle}">${escapeHtml(doc.title)}</h1>
      <p class="${C.coverLede}">${doc.lede}</p>

      <div>
        <span class="${C.pill}">Edition: ${doc.edition}</span>
        <span class="${C.pill}">Levels: ${escapeHtml(doc.levels.join(', '))}</span>
        <span class="${C.pill}">Widths: ${escapeHtml(doc.widths.map((w) => `${w} (${WIDTH_PRESETS[w].width}px)`).join(', '))}</span>
        <span class="${anyWeightSupported ? C.pill : C.pillMuted}">Weights: ${escapeHtml(doc.weights.join(', '))}${anyWeightSupported ? '' : ' (no-op)'}</span>
        <span class="${C.pill}">Sheets: ${totalPages}</span>
      </div>

      <div class="${C.notice}">${weightNote}</div>

      <div class="${C.coverSection}">
        <h2 class="${C.coverHeading}">Design-system sources</h2>
        <table class="${C.metaTable}">
          <thead>
            <tr>
              <th class="${C.th}">Variant</th>
              <th class="${C.th}">Source</th>
              <th class="${C.th}">Version</th>
              <th class="${C.th}">DS commit</th>
              <th class="${C.th}">Samples commit</th>
              <th class="${C.th}">data-weight</th>
            </tr>
          </thead>
          <tbody>
            ${variantRows}
          </tbody>
        </table>
      </div>

      <div class="${C.coverSection}">
        <h2 class="${C.coverHeading}">Samples index</h2>
        <div class="${C.tocGrid}">
          ${tocRows}
        </div>
      </div>

      ${failureNote}
    </div>
    <footer class="${C.sheetFoot}">
      <span class="${C.kicker}">rtkelly-labs/design-system · apps/samples · ${editionLabel}</span>
      <span class="${C.kicker}">01 / ${String(totalPages).padStart(2, '0')}</span>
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

  const image = imgSrc
    ? `<img class="${C.plateImage}" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(`${plate.sampleTitle} — ${plate.pathLabel} (${plate.level}, ${plate.widthId}, ${variant.label})`)}" style="max-height:${imageMaxHeightMm.toFixed(2)}mm" />`
    : '';
  // The thumbnail links to the full-resolution capture: the viewer opens it in place,
  // and without scripts (or in the PDF) the link still goes to the image.
  const fullSrc = plate.imagePath ?? imgSrc;
  const body = imgSrc
    ? `<a class="contents cursor-zoom-in" data-cv-full href="${escapeHtml(fullSrc!)}">${image}</a>`
    : `<div class="${C.plateError}">Capture failed: ${escapeHtml(plate.error ?? 'unknown error')}</div>`;

  return `<article
    class="${C.plate}"
    style="height:${cellHeightMm.toFixed(2)}mm"
    data-variant="${escapeHtml(plate.variantId)}"
    data-sample="${escapeHtml(plate.sample)}"
    data-path="${escapeHtml(plate.pathId)}"
    data-level="${escapeHtml(plate.level)}"
    data-width="${escapeHtml(plate.widthId)}"
    data-weight="${escapeHtml(plate.weight)}"
    data-weight-noop="${plate.weightNoOp ? 'true' : 'false'}"
  >
    <div class="${C.plateHead}">
      <div class="${C.plateHeadRow}">
        <span class="${C.plateTitle}">${escapeHtml(plate.sample)} / ${escapeHtml(plate.pathId)} · ${escapeHtml(plate.level)}</span>
        <span class="${C.plateMeta}">${escapeHtml(widthText)} · ${escapeHtml(weightText)}</span>
      </div>
      <div class="${C.plateHeadRow}">
        <span class="${C.plateMeta}">${escapeHtml(variant.label)}</span>
        <span class="${C.plateMeta}">${escapeHtml(sourceLine)}</span>
      </div>
    </div>
    <div class="${C.plateFrame}">${body}</div>
    <div class="${C.plateFoot}">
      <div class="${C.plateFootLine}">${escapeHtml(formatFactsBar(plate.facts))}</div>
      <div class="${plate.alignment && plate.alignment.misalignedRowCount > 0 ? C.plateFootWarn : C.plateFootLine}">${escapeHtml(formatAlignmentBar(plate.alignment))}</div>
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
    class="${C.sheet}"
    id="sheet-${sheet.pageNumber}"
    data-sheet="${sheet.pageNumber}"
    data-edition="detail"
    data-sample="${escapeHtml(sheet.sample)}"
    data-path="${escapeHtml(sheet.pathId)}"
    data-width="${escapeHtml(sheet.widthId)}"
  >
    <header class="${C.sheetHead}">
      <span class="${C.kickerStrong}">${escapeHtml(sheet.sampleTitle)} · ${escapeHtml(sheet.pathLabel)}</span>
      <span class="${C.kicker}">${escapeHtml(scope)}</span>
    </header>
    <div class="${C.sheetBody}">
      <div class="${C.plateGrid}" style="${gridStyle}">
        ${platesHtml}
      </div>
    </div>
    <footer class="${C.sheetFoot}">
      <span class="${C.kicker}">${escapeHtml(footLeft)}</span>
      <span class="${C.kicker}">${String(sheet.pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</span>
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
      return `<div class="${C.summaryRowGrid}" style="${gridStyle}" data-row-width="${escapeHtml(row.widthId)}">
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
    class="${C.sheet}"
    id="sheet-${sheet.pageNumber}"
    data-sheet="${sheet.pageNumber}"
    data-edition="summary"
    data-sample="${escapeHtml(sheet.sample)}"
    data-path="${escapeHtml(sheet.pathId)}"
  >
    <header class="${C.sheetHead}">
      <span class="${C.kickerStrong}">${escapeHtml(sheet.sampleTitle)} · ${escapeHtml(sheet.pathLabel)}</span>
      <span class="${C.kicker}">${escapeHtml(scope)}</span>
    </header>
    <div class="${C.sheetBody}">
      <div class="${C.summaryRows}">
        ${rowsHtml}
      </div>
    </div>
    <footer class="${C.sheetFoot}">
      <span class="${C.kicker}">${escapeHtml(footLeft)}</span>
      <span class="${C.kicker}">${String(sheet.pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</span>
    </footer>
  </section>`;
}

function wrapHtmlDocument(title: string, body: string): string {
  return `<!doctype html>
<html lang="en" class="${C.html}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body>
${body}
${VIEWER_MARKUP}
<script>${VIEWER_SCRIPT}</script>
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
