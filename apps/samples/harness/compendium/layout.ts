/**
 * Pure A4 sheet and plate layout mathematics for the Samples Compendium.
 *
 * Every dimension is in millimetres on A4 portrait (210 × 297 mm). Keeping the
 * geometry pure lets unit tests prove that no sheet can overflow its paper box.
 */
import type { PlateShape } from './shape.ts';
import type { PlateStrength } from './strength.ts';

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
/** Height reserved inside each plate card for its metadata header, facts/alignment strip and borders (mm). */
export const PLATE_CHROME_MM = 18;
/** Minimum height required to include an optional phone row beneath the desktop row on a summary sheet (mm). */
export const MIN_SUMMARY_PHONE_HEIGHT_MM = 110;
/** Spread threshold (px) above which a horizontal control row is flagged as misaligned. */
export const ALIGNMENT_SPREAD_THRESHOLD_PX = 1;

/** `review` is the screen-first review page (review.html) with its element inventories; it prints no PDF. */
export type CompendiumEdition = 'summary' | 'detail' | 'both' | 'review';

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

export interface PlateFacts {
  /** Visible elements drawn strong (nearest `data-weight="strong"`, or strong border/shadow drawing otherwise). */
  strongElements: number;
  /** Visible elements with a full 4-sided border (width >= 1px, non-transparent). */
  framedElements: number;
  /** Visible elements with a non-zero offset box-shadow. */
  offsetShadowElements: number;
  /** Visible elements rendering uppercase label text. */
  uppercaseLabels: number;
  /** How strong the first screen reads, by area (`strength.ts`). Absent from older captures. */
  strength?: PlateStrength;
  /** What the skeleton shows wrong with the framing (`shape.ts`). Absent from older captures. */
  shape?: PlateShape;
}

export interface AlignmentItemMeasurement {
  /** Compact CSS selector identifying this control or label. */
  selector: string;
  /** Short readable label (tag/slot/text). */
  label: string;
  /** Border-box height in CSS px. */
  heightPx: number;
  /** Vertical centre `(top + height / 2)` in CSS px. */
  centerYPx: number;
}

export interface AlignmentRowMeasurement {
  /** Compact CSS selector for the flex row or toolbar container. */
  selector: string;
  /** Document-relative bounding box of the horizontal row in CSS px (used for detail overlays). */
  rect: { x: number; y: number; width: number; height: number };
  /** `max(heightPx) - min(heightPx)` across controls/labels on this line, in CSS px. */
  heightSpreadPx: number;
  /** `max(centerYPx) - min(centerYPx)` across controls/labels on this line, in CSS px. */
  centerSpreadPx: number;
  /** Controls and labels sitting on this horizontal line. */
  items: readonly AlignmentItemMeasurement[];
}

export interface AlignmentSummary {
  /** Total horizontal control/label rows measured on this plate. */
  rowCount: number;
  /** Count of rows with `heightSpreadPx > 1` or `centerSpreadPx > 1`. */
  misalignedRowCount: number;
  /** Worst `heightSpreadPx` across all measured rows on this plate. */
  maxHeightSpreadPx: number;
  /** Worst `centerSpreadPx` across all measured rows on this plate. */
  maxCenterSpreadPx: number;
  /** Worst rows sorted by `max(heightSpreadPx, centerSpreadPx)` descending. */
  worstRows: readonly AlignmentRowMeasurement[];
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
  /** Relative path from `compendium/` to the full-resolution PNG (undefined if not captured or failed). */
  imagePath?: string;
  /** Relative path from `compendium/` to the compact JPEG used in the summary edition. */
  summaryImagePath?: string;
  /** Review edition: a clean 1x JPEG (no overlays) and the element inventory beside it. */
  reviewImagePath?: string;
  inventoryPath?: string;
  /** Review edition: the same render as a lossless PNG, for the pixel detectors. */
  pixelPath?: string;
  /** Review edition: the view as its skeleton, borders only (skeleton.ts). */
  skeletonPath?: string;
  /** DOM facts measured at capture time right before screenshotting. */
  facts?: PlateFacts;
  /** Horizontal control/label alignment measurements captured from the DOM. */
  alignment?: AlignmentSummary;
  /** Error message if this path could not be captured deterministically. */
  error?: string;
  /** The variant's build has no such page (it answered 404): the view exists on one side only. */
  absent?: boolean;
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

export interface SummaryRowGeometry {
  columns: number;
  cellWidthMm: number;
  cellHeightMm: number;
  imageMaxWidthMm: number;
  imageMaxHeightMm: number;
  renderedWidthMm: number;
  renderedHeightMm: number;
  totalWidthMm: number;
}

/**
 * Compute exact millimetres for one horizontal row of plates on a summary A4 sheet.
 * Sizes the row tightly to its natural aspect-ratio height up to `maxRowHeightMm`.
 */
export function computeSummaryRowGeometry(
  columns: number,
  maxRowHeightMm: number,
  viewportWidth: number,
  viewportHeight: number,
): SummaryRowGeometry {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError(`columns must be >= 1, got ${columns}`);
  if (maxRowHeightMm <= PLATE_CHROME_MM) {
    throw new RangeError(`maxRowHeightMm must exceed PLATE_CHROME_MM (${PLATE_CHROME_MM}), got ${maxRowHeightMm}`);
  }
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    throw new RangeError(`viewport dimensions must be positive, got ${viewportWidth}x${viewportHeight}`);
  }

  const cellWidthMm = (CONTENT_WIDTH_MM - (columns - 1) * PLATE_GAP_MM) / columns;
  const imageMaxWidthMm = Math.max(1, cellWidthMm - 2);
  const aspect = viewportWidth / viewportHeight;
  const naturalImageHeightMm = imageMaxWidthMm / aspect;
  const naturalCellHeightMm = naturalImageHeightMm + PLATE_CHROME_MM;
  const cellHeightMm = Math.min(maxRowHeightMm, naturalCellHeightMm);
  const imageMaxHeightMm = Math.max(1, cellHeightMm - PLATE_CHROME_MM);

  let renderedWidthMm = imageMaxWidthMm;
  let renderedHeightMm = renderedWidthMm / aspect;
  if (renderedHeightMm > imageMaxHeightMm) {
    renderedHeightMm = imageMaxHeightMm;
    renderedWidthMm = renderedHeightMm * aspect;
  }

  const totalWidthMm = columns * cellWidthMm + (columns - 1) * PLATE_GAP_MM;

  return {
    columns,
    cellWidthMm,
    cellHeightMm,
    imageMaxWidthMm,
    imageMaxHeightMm,
    renderedWidthMm,
    renderedHeightMm,
    totalWidthMm,
  };
}

export interface SummarySheetRow {
  label: string;
  widthId: WidthPresetId;
  weight?: WeightValue;
  level?: string;
  geometry: SummaryRowGeometry;
  plates: readonly PlateRecord[];
}

export interface SummarySheet {
  pageNumber: number;
  sample: string;
  sampleTitle: string;
  pathId: string;
  pathLabel: string;
  /** Optional weight scope when multi-variant multi-weight splits a sample across sheets. */
  weightScope?: WeightValue;
  totalWidthMm: number;
  totalHeightMm: number;
  rows: readonly SummarySheetRow[];
}

/**
 * Group and paginate default-path plates for the compact **Summary** edition.
 *
 * - Single-variant mode: one A4 sheet per sample. Desktop plates sit side by side
 *   (Sketch | Midnight) in one row per weight. When only a single weight is present
 *   and phone plates were captured, a single phone row is added beneath if it fits
 *   within `CONTENT_HEIGHT_MM` with at least `MIN_SUMMARY_PHONE_HEIGHT_MM` height.
 * - Multi-variant mode (`--variant`): variants sit side by side at desktop width
 *   in one row per `(weight, level)`. If all rows fit on one A4 page, they share
 *   one sheet; otherwise rows are split by weight so Sketch and Midnight stay paired.
 */
export function paginateSummaryPlates(
  plates: readonly PlateRecord[],
  variantCount: number,
  startPageNumber = 2,
): SummarySheet[] {
  const defaultPlates = plates.filter((p) => p.pathId === 'default');
  const isComparison = variantCount > 1;

  // Group default-path plates by sample, preserving insertion order.
  const sampleOrder: string[] = [];
  const bySample = new Map<string, PlateRecord[]>();
  for (const plate of defaultPlates) {
    let list = bySample.get(plate.sample);
    if (!list) {
      list = [];
      bySample.set(plate.sample, list);
      sampleOrder.push(plate.sample);
    }
    list.push(plate);
  }

  const sheets: SummarySheet[] = [];
  let pageNumber = startPageNumber;

  for (const slug of sampleOrder) {
    const samplePlates = bySample.get(slug)!;
    const desktopPlates = samplePlates.filter((p) => p.widthId === 'desktop');
    const phonePlates = samplePlates.filter((p) => p.widthId === 'phone');
    const primaryPlates = desktopPlates.length > 0 ? desktopPlates : samplePlates;
    const first = primaryPlates[0]!;

    const candidateRows: SummarySheetRow[] = [];

    if (!isComparison) {
      // Group desktop plates by weight (preserving order).
      const weightOrder: WeightValue[] = [];
      const byWeight = new Map<WeightValue, PlateRecord[]>();
      for (const p of desktopPlates) {
        let list = byWeight.get(p.weight);
        if (!list) {
          list = [];
          byWeight.set(p.weight, list);
          weightOrder.push(p.weight);
        }
        list.push(p);
      }

      const desktopPreset = WIDTH_PRESETS.desktop;
      for (const w of weightOrder) {
        const list = byWeight.get(w)!;
        for (const slice of chunk(list, 2)) {
          const cols = Math.min(2, Math.max(1, slice.length));
          const geom = computeSummaryRowGeometry(cols, CONTENT_HEIGHT_MM, desktopPreset.width, desktopPreset.height);
          candidateRows.push({
            label: w === 'default' ? `Desktop (${desktopPreset.width}px)` : `Desktop (${desktopPreset.width}px) · weight: ${w}`,
            widthId: 'desktop',
            weight: w,
            geometry: geom,
            plates: slice,
          });
        }
      }

      // Add a single phone row beneath if there is 1 desktop row and the phone row fits comfortably.
      if (candidateRows.length === 1 && phonePlates.length > 0) {
        const desktopRow = candidateRows[0]!;
        const matchingPhone = phonePlates.filter((p) => p.weight === desktopRow.weight).slice(0, 2);
        const remainingHeight = CONTENT_HEIGHT_MM - desktopRow.geometry.cellHeightMm - PLATE_GAP_MM;
        if (matchingPhone.length > 0 && remainingHeight >= MIN_SUMMARY_PHONE_HEIGHT_MM) {
          const phonePreset = WIDTH_PRESETS.phone;
          const cols = Math.min(2, Math.max(1, matchingPhone.length));
          const geom = computeSummaryRowGeometry(cols, remainingHeight, phonePreset.width, phonePreset.height);
          candidateRows.push({
            label:
              desktopRow.weight === 'default'
                ? `Phone (${phonePreset.width}px)`
                : `Phone (${phonePreset.width}px) · weight: ${desktopRow.weight}`,
            widthId: 'phone',
            weight: desktopRow.weight,
            geometry: geom,
            plates: matchingPhone,
          });
        }
      }

      // Fallback if user ran `--widths phone` with no desktop plates.
      if (candidateRows.length === 0 && phonePlates.length > 0) {
        const phonePreset = WIDTH_PRESETS.phone;
        const phoneWeightOrder: WeightValue[] = [];
        const phoneByWeight = new Map<WeightValue, PlateRecord[]>();
        for (const p of phonePlates) {
          let list = phoneByWeight.get(p.weight);
          if (!list) {
            list = [];
            phoneByWeight.set(p.weight, list);
            phoneWeightOrder.push(p.weight);
          }
          list.push(p);
        }
        for (const w of phoneWeightOrder) {
          const list = phoneByWeight.get(w)!;
          for (const slice of chunk(list, 2)) {
            const cols = Math.min(2, Math.max(1, slice.length));
            const geom = computeSummaryRowGeometry(cols, CONTENT_HEIGHT_MM, phonePreset.width, phonePreset.height);
            candidateRows.push({
              label: w === 'default' ? `Phone (${phonePreset.width}px)` : `Phone (${phonePreset.width}px) · weight: ${w}`,
              widthId: 'phone',
              weight: w,
              geometry: geom,
              plates: slice,
            });
          }
        }
      }
    } else {
      // Comparison mode: variants side by side at desktop width, one row per (weight, level).
      const compSource = desktopPlates.length > 0 ? desktopPlates : phonePlates;
      const widthId = compSource[0]!.widthId;
      const preset = WIDTH_PRESETS[widthId];
      const maxCols = Math.min(3, Math.max(2, variantCount));

      const groupOrder: string[] = [];
      const groups = new Map<string, PlateRecord[]>();
      for (const p of compSource) {
        const key = `${p.weight}\0${p.level}`;
        let list = groups.get(key);
        if (!list) {
          list = [];
          groups.set(key, list);
          groupOrder.push(key);
        }
        list.push(p);
      }

      for (const key of groupOrder) {
        const list = groups.get(key)!;
        const rep = list[0]!;
        for (const slice of chunk(list, maxCols)) {
          const cols = Math.min(maxCols, Math.max(2, slice.length));
          const geom = computeSummaryRowGeometry(cols, CONTENT_HEIGHT_MM, preset.width, preset.height);
          candidateRows.push({
            label:
              rep.weight === 'default'
                ? `${rep.level} · ${widthId} (${preset.width}px)`
                : `${rep.level} · ${widthId} (${preset.width}px) · weight: ${rep.weight}`,
            widthId,
            weight: rep.weight,
            level: rep.level,
            geometry: geom,
            plates: slice,
          });
        }
      }
    }

    // Pack candidate rows into A4 sheets without ever exceeding CONTENT_HEIGHT_MM.
    const totalAllHeight =
      candidateRows.reduce((sum, r) => sum + r.geometry.cellHeightMm, 0) +
      Math.max(0, candidateRows.length - 1) * PLATE_GAP_MM;

    let rowBuckets: SummarySheetRow[][];
    if (totalAllHeight <= CONTENT_HEIGHT_MM + 1e-6) {
      rowBuckets = [candidateRows];
    } else {
      // Prefer splitting cleanly by weight when multiple weights exist, then greedily if still needed.
      const weightBuckets = new Map<string, SummarySheetRow[]>();
      const weightBucketOrder: string[] = [];
      for (const row of candidateRows) {
        const k = row.weight ?? 'default';
        let b = weightBuckets.get(k);
        if (!b) {
          b = [];
          weightBuckets.set(k, b);
          weightBucketOrder.push(k);
        }
        b.push(row);
      }

      rowBuckets = [];
      for (const k of weightBucketOrder) {
        const rowsForWeight = weightBuckets.get(k)!;
        let current: SummarySheetRow[] = [];
        let currentHeight = 0;
        for (const row of rowsForWeight) {
          const added = current.length === 0 ? row.geometry.cellHeightMm : PLATE_GAP_MM + row.geometry.cellHeightMm;
          if (current.length > 0 && currentHeight + added > CONTENT_HEIGHT_MM + 1e-6) {
            rowBuckets.push(current);
            current = [row];
            currentHeight = row.geometry.cellHeightMm;
          } else {
            current.push(row);
            currentHeight += added;
          }
        }
        if (current.length > 0) rowBuckets.push(current);
      }
    }

    for (const rows of rowBuckets) {
      const totalHeightMm =
        rows.reduce((sum, r) => sum + r.geometry.cellHeightMm, 0) + Math.max(0, rows.length - 1) * PLATE_GAP_MM;
      const totalWidthMm = Math.max(...rows.map((r) => r.geometry.totalWidthMm));
      const distinctWeights = new Set(rows.map((r) => r.weight).filter(Boolean));
      sheets.push({
        pageNumber,
        sample: first.sample,
        sampleTitle: first.sampleTitle,
        pathId: first.pathId,
        pathLabel: first.pathLabel,
        weightScope: rowBuckets.length > 1 && distinctWeights.size === 1 ? rows[0]!.weight : undefined,
        totalWidthMm,
        totalHeightMm,
        rows,
      });
      pageNumber += 1;
    }
  }

  return sheets;
}

export interface SummaryJsonPlate {
  sample: string;
  sampleTitle: string;
  path: string;
  pathLabel: string;
  level: string;
  width: WidthPresetId;
  viewport: { width: number; height: number };
  weight: WeightValue;
  weightNoOp: boolean;
  variant: string;
  designSystem: {
    source: string;
    version: string;
    commit: string | null;
    dirty: boolean;
  };
  imagePath: string | null;
  facts: PlateFacts | null;
  alignment: AlignmentSummary | null;
  error?: string;
}

export interface SummaryJson {
  schemaVersion: 1;
  edition: 'summary';
  samplesCount: number;
  pageCount: number;
  variants: readonly VariantMetadata[];
  plates: readonly SummaryJsonPlate[];
}

/**
 * Build the agent-readable `compendium/summary.json` payload from the paginated
 * summary sheets and variant metadata.
 */
export function buildSummaryJson(
  sheets: readonly SummarySheet[],
  variants: readonly VariantMetadata[],
): SummaryJson {
  const variantsById = new Map(variants.map((v) => [v.id, v]));
  const distinctSamples = new Set(sheets.map((s) => s.sample));
  const plates: SummaryJsonPlate[] = [];

  for (const sheet of sheets) {
    for (const row of sheet.rows) {
      for (const plate of row.plates) {
        const variant = variantsById.get(plate.variantId);
        const entry: SummaryJsonPlate = {
          sample: plate.sample,
          sampleTitle: plate.sampleTitle,
          path: plate.pathId,
          pathLabel: plate.pathLabel,
          level: plate.level,
          width: plate.widthId,
          viewport: { width: plate.viewportWidth, height: plate.viewportHeight },
          weight: plate.weight,
          weightNoOp: plate.weightNoOp,
          variant: variant?.label ?? plate.variantId,
          designSystem: {
            source: variant?.designSystemSource ?? 'unknown',
            version: variant?.designSystemVersion ?? 'unknown',
            commit: variant?.designSystemSha ?? null,
            dirty: variant?.designSystemDirty ?? false,
          },
          imagePath: plate.summaryImagePath ?? plate.imagePath ?? null,
          facts: plate.facts ?? null,
          alignment: plate.alignment
            ? {
                ...plate.alignment,
                worstRows: plate.alignment.worstRows.slice(0, 5),
              }
            : null,
        };
        if (plate.error) entry.error = plate.error;
        plates.push(entry);
      }
    }
  }

  return {
    schemaVersion: 1,
    edition: 'summary',
    samplesCount: distinctSamples.size,
    pageCount: 1 + sheets.length,
    variants,
    plates,
  };
}
