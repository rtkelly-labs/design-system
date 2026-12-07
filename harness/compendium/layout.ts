/**
 * Pure A4 sheet and plate layout mathematics for the Samples Compendium.
 *
 * Every dimension is in millimetres on A4 portrait (210 × 297 mm). Keeping the
 * geometry pure lets unit tests prove that no sheet can overflow its paper box.
 */

export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;

export const SHEET_PADDING_X_MM = 12;
export const SHEET_PADDING_TOP_MM = 10;
export const SHEET_PADDING_BOTTOM_MM = 9;
export const SHEET_HEADER_MM = 10;
export const SHEET_FOOTER_MM = 8;
export const SHEET_INNER_PAD_Y_MM = 4;

/** Printable width inside a sheet's side padding (mm). */
export const CONTENT_WIDTH_MM = A4_WIDTH_MM - 2 * SHEET_PADDING_X_MM; // 186mm
/** Printable height between the sheet header and footer (mm). */
export const CONTENT_HEIGHT_MM =
  A4_HEIGHT_MM - SHEET_PADDING_TOP_MM - SHEET_PADDING_BOTTOM_MM - SHEET_HEADER_MM - SHEET_FOOTER_MM - 2 * SHEET_INNER_PAD_Y_MM; // 252mm

export const PLATE_GAP_MM = 5;
/** Height reserved inside each plate card for its metadata header and borders (mm). */
export const PLATE_CHROME_MM = 11;

export type WidthPresetId = 'desktop' | 'phone';

export interface WidthPreset {
  id: WidthPresetId;
  label: string;
  width: number;
  height: number;
}

export const WIDTH_PRESETS: Readonly<Record<WidthPresetId, WidthPreset>> = {
  desktop: { id: 'desktop', label: 'Desktop', width: 1280, height: 800 },
  phone: { id: 'phone', label: 'Phone', width: 390, height: 844 },
};

export const DEFAULT_WIDTHS: readonly WidthPresetId[] = ['desktop', 'phone'];

export type WeightValue = 'default' | 'strong' | 'quiet';

export interface VariantMetadata {
  id: string;
  label: string;
  samplesSha: string;
  samplesDirty: boolean;
  designSystemSource: string;
  designSystemVersion: string;
  designSystemSha: string | null;
  designSystemDirty: boolean;
  weightSupported: boolean;
}

export interface PlateRecord {
  variantId: string;
  sample: string;
  sampleTitle: string;
  pathId: string;
  pathLabel: string;
  level: string;
  widthId: WidthPresetId;
  viewportWidth: number;
  viewportHeight: number;
  weight: WeightValue;
  weightNoOp: boolean;
  /** Relative path from `compendium/index.html` to the captured PNG (undefined if capture failed). */
  imagePath?: string;
  /** Error message if this path could not be captured deterministically. */
  error?: string;
}

export interface GridGeometry {
  columns: number;
  rows: number;
  cellWidthMm: number;
  cellHeightMm: number;
  imageMaxWidthMm: number;
  imageMaxHeightMm: number;
  renderedWidthMm: number;
  renderedHeightMm: number;
  totalWidthMm: number;
  totalHeightMm: number;
}

/**
 * Compute exact millimetres for a `columns × rows` grid of plates on one A4
 * sheet, fitting each screenshot to its cell while preserving aspect ratio.
 */
export function computeGridGeometry(
  columns: number,
  rows: number,
  viewportWidth: number,
  viewportHeight: number,
): GridGeometry {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError(`columns must be >= 1, got ${columns}`);
  if (!Number.isInteger(rows) || rows < 1) throw new RangeError(`rows must be >= 1, got ${rows}`);
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    throw new RangeError(`viewport dimensions must be positive, got ${viewportWidth}x${viewportHeight}`);
  }

  const cellWidthMm = (CONTENT_WIDTH_MM - (columns - 1) * PLATE_GAP_MM) / columns;
  const cellHeightMm = (CONTENT_HEIGHT_MM - (rows - 1) * PLATE_GAP_MM) / rows;
  const imageMaxWidthMm = Math.max(1, cellWidthMm - 2);
  const imageMaxHeightMm = Math.max(1, cellHeightMm - PLATE_CHROME_MM);

  const aspect = viewportWidth / viewportHeight;
  let renderedWidthMm = imageMaxWidthMm;
  let renderedHeightMm = renderedWidthMm / aspect;
  if (renderedHeightMm > imageMaxHeightMm) {
    renderedHeightMm = imageMaxHeightMm;
    renderedWidthMm = renderedHeightMm * aspect;
  }

  const totalWidthMm = columns * cellWidthMm + (columns - 1) * PLATE_GAP_MM;
  const totalHeightMm = rows * cellHeightMm + (rows - 1) * PLATE_GAP_MM;

  return {
    columns,
    rows,
    cellWidthMm,
    cellHeightMm,
    imageMaxWidthMm,
    imageMaxHeightMm,
    renderedWidthMm,
    renderedHeightMm,
    totalWidthMm,
    totalHeightMm,
  };
}

export interface PlateSheet {
  /** 1-based sheet number across the whole document (cover is page 1, so plate sheets start at 2). */
  pageNumber: number;
  sample: string;
  sampleTitle: string;
  pathId: string;
  pathLabel: string;
  widthId: WidthPresetId;
  weight: WeightValue;
  /** Optional level label when the sheet is scoped to a single level (e.g. phone comparison). */
  levelScope?: string;
  geometry: GridGeometry;
  plates: readonly PlateRecord[];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Group and paginate captured plates onto A4 sheets.
 *
 * - Single-variant mode: pairs levels on the same sheet for each `(sample, path, width, weight)`:
 *   desktop plates stack 1×2 (180 × 112.5 mm each); phone plates sit 2×1 side by side (90.5 × 195.9 mm each).
 * - Multi-variant (comparison) mode: places variants side by side in columns for each
 *   `(sample, path, width, weight)` so parallel theme designs compare plate by plate.
 *   For 2 variants at desktop width, 2 levels stack as 2 rows of 2 columns (2×2);
 *   for >2 variants or phone width, each sheet shows one level per sheet in 2-column rows.
 */
export function paginatePlates(
  plates: readonly PlateRecord[],
  variantCount: number,
  startPageNumber = 2,
): PlateSheet[] {
  const sheets: PlateSheet[] = [];
  let pageNumber = startPageNumber;

  const isComparison = variantCount > 1;

  // Preserve insertion order of groups so sheets follow registry order.
  const groupOrder: string[] = [];
  const groups = new Map<string, PlateRecord[]>();

  for (const plate of plates) {
    // In comparison mode with phone width or >2 variants, scope each sheet to one level so
    // side-by-side columns stay aligned by variant.
    const scopeByLevel = isComparison && (plate.widthId === 'phone' || variantCount > 2);
    const key = scopeByLevel
      ? `${plate.sample}\0${plate.pathId}\0${plate.widthId}\0${plate.weight}\0${plate.level}`
      : `${plate.sample}\0${plate.pathId}\0${plate.widthId}\0${plate.weight}`;
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
      groupOrder.push(key);
    }
    list.push(plate);
  }

  for (const key of groupOrder) {
    const list = groups.get(key)!;
    const first = list[0]!;
    const preset = WIDTH_PRESETS[first.widthId];
    const scopeByLevel = isComparison && (first.widthId === 'phone' || variantCount > 2);

    let columns: number;
    let rows: number;
    if (!isComparison) {
      if (first.widthId === 'phone') {
        columns = Math.min(2, Math.max(1, list.length));
        rows = 1;
      } else {
        columns = 1;
        rows = Math.min(2, Math.max(1, list.length));
      }
    } else if (first.widthId === 'phone') {
      columns = Math.min(2, Math.max(1, list.length));
      rows = 1;
    } else {
      columns = 2;
      rows = Math.min(2, Math.max(1, Math.ceil(list.length / 2)));
    }

    const perSheet = columns * rows;
    for (const slice of chunk(list, perSheet)) {
      const actualRows = Math.max(1, Math.ceil(slice.length / columns));
      const geometry = computeGridGeometry(columns, actualRows, preset.width, preset.height);
      sheets.push({
        pageNumber,
        sample: first.sample,
        sampleTitle: first.sampleTitle,
        pathId: first.pathId,
        pathLabel: first.pathLabel,
        widthId: first.widthId,
        weight: first.weight,
        levelScope: scopeByLevel ? first.level : undefined,
        geometry,
        plates: slice,
      });
      pageNumber += 1;
    }
  }

  return sheets;
}
