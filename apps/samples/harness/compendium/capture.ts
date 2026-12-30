/**
 * Playwright capture and Chromium A4 PDF printing for the Samples Compendium.
 *
 * Uses a single Chromium browser instance and, by default, one page at a time to
 * stay light on shared machines; `--workers` captures several at once. No sleeps: waits for load, fonts, semantic locator
 * visibility, and two animation frames for layout settlement.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { SAMPLES } from '../../src/samples/registry.ts';
import {
  ALIGNMENT_SPREAD_THRESHOLD_PX,
  WIDTH_PRESETS,
  type AlignmentRowMeasurement,
  type AlignmentSummary,
  type CompendiumEdition,
  type PlateFacts,
  type PlateRecord,
  type VariantMetadata,
  type WeightValue,
  type WidthPresetId,
} from './layout.ts';
import { measureDomInventory } from './inventory.ts';
import { measureStrength } from './strength.ts';
import { measureShape } from './shape.ts';
import { captureSkeleton } from './skeleton.ts';
import { pathsForSample, type SamplePath } from './paths.ts';

export interface ServedVariant {
  meta: VariantMetadata;
  origin: string;
}

export interface CaptureOptions {
  variants: readonly ServedVariant[];
  samples: readonly string[];
  levels: readonly string[];
  widths: readonly WidthPresetId[];
  weights: readonly WeightValue[];
  edition: CompendiumEdition;
  outDir: string;
  /** Samples another variant registers and this checkout does not (slug → title): captured on their default path, absent where they 404. */
  otherSamples?: ReadonlyMap<string, string>;
  /** Pages captured at once, each in its own context. Default 1. */
  workers?: number;
}

/** One plate to capture. */
interface Plate {
  slug: string;
  title: string;
  path: SamplePath;
  level: string;
  variant: ServedVariant;
  weight: WeightValue;
  widthId: WidthPresetId;
  isSummaryPlate: boolean;
}

/** The path for a sample this checkout does not register: the page as it opens. */
const OTHER_SAMPLE_PATH: SamplePath = { id: 'default', label: 'Default', description: 'The sample as it opens; registered by another variant only.', kind: 'default' };

/**
 * Inspect built CSS files in a static export `out/` for `data-weight` rules
 * (design-system PR #509). Returns `false` when the source does not yet style
 * molecule weights, so the compendium labels the axis honestly as a no-op.
 */
export function detectWeightSupport(outDir: string): boolean {
  const staticDir = path.join(outDir, '_next', 'static');
  if (!existsSync(staticDir)) return false;

  const stack = [staticDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        stack.push(full);
      } else if (entry.endsWith('.css')) {
        const css = readFileSync(full, 'utf8');
        if (css.includes('data-weight')) return true;
      }
    }
  }
  return false;
}

/** Locate a usable Chromium binary, falling back to any cached Playwright Chromium on the host. */
export function resolveChromiumExecutable(): string | undefined {
  const explicit = process.env.DS_COMPENDIUM_CHROMIUM || process.env.DS_REPORT_CHROMIUM;
  if (explicit) return explicit;

  const expected = chromium.executablePath();
  if (existsSync(expected)) return undefined; // Let Playwright use its default.

  const cacheRoots = [
    path.join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    path.join(homedir(), '.cache', 'ms-playwright'),
  ];
  for (const root of cacheRoots) {
    if (!existsSync(root)) continue;
    const candidates = readdirSync(root)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const dir of candidates) {
      const macApp = path.join(
        root,
        dir,
        'chrome-mac-arm64',
        'Google Chrome for Testing.app',
        'Contents',
        'MacOS',
        'Google Chrome for Testing',
      );
      if (existsSync(macApp)) return macApp;
      const macX64 = path.join(
        root,
        dir,
        'chrome-mac',
        'Chromium.app',
        'Contents',
        'MacOS',
        'Chromium',
      );
      if (existsSync(macX64)) return macX64;
      const linuxBin = path.join(root, dir, 'chrome-linux', 'chrome');
      if (existsSync(linuxBin)) return linuxBin;
    }
  }
  return undefined;
}

export async function launchChromium(): Promise<Browser> {
  const executablePath = resolveChromiumExecutable();
  try {
    return await chromium.launch(executablePath ? { executablePath } : undefined);
  } catch (error) {
    throw new Error(
      `Could not launch Chromium for the compendium. Install Playwright's browser with:\n` +
        `  npx playwright install chromium\n` +
        `or point DS_COMPENDIUM_CHROMIUM at a local Chromium binary.\n\n` +
        String(error),
    );
  }
}

/** Wait for fonts and two animation frames so React updates and layout settle without sleeps. */
async function settlePage(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    // A transition still playing gives the measurements a shadow or a frame
    // halfway, a different one each run. The screenshot ends finite animations
    // too, so the counts under a plate are of what the plate shows.
    for (const animation of document.getAnimations()) {
      if (Number.isFinite(Number(animation.effect?.getComputedTiming().endTime))) animation.finish();
    }
  });
}

function buildSampleUrl(origin: string, slug: string, level: string, weight: WeightValue): string {
  const url = new URL(`/${slug}/`, origin);
  url.searchParams.set('embed', '1');
  url.searchParams.set('level', level);
  if (weight !== 'default') url.searchParams.set('weight', weight);
  return url.toString();
}

const safeSegment = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '_');

/**
 * Measure visual-weight facts directly from the rendered DOM at capture time:
 * - `strongElements`: visible elements drawn strong (explicit `data-weight="strong"`,
 *   framed/shadowed elements whose nearest `[data-weight]` is `"strong"`, or framed/shadowed
 *   elements drawn with strong borders/offset shadows when no ancestor sets `data-weight`).
 * - `framedElements`: visible elements with a full 4-sided non-transparent border (>= 1px).
 * - `offsetShadowElements`: visible elements with a non-zero offset `box-shadow`.
 * - `uppercaseLabels`: visible text-owning elements rendered in uppercase (`text-transform: uppercase`
 *   or short literal all-caps labels).
 */
export async function measureDomFacts(page: Page, fullPage = true): Promise<PlateFacts> {
  // A viewport plate shows only the viewport, so its facts count only what intersects it.
  return page.evaluate((viewportOnly: boolean) => {
    const isTransparent = (color: string): boolean => {
      if (!color || color === 'transparent') return true;
      const m = color.match(/rgba?\([^)]*,\s*([0-9.]+)\s*\)/);
      if (m && Number(m[1]) === 0) return true;
      const slash = color.match(/\/\s*([0-9.]+)%?\s*\)/);
      if (slash && Number(slash[1]) === 0) return true;
      return false;
    };

    const hasNonZeroOffsetShadow = (boxShadow: string): boolean => {
      if (!boxShadow || boxShadow === 'none') return false;
      // Split comma-separated shadows outside parentheses.
      const parts: string[] = [];
      let depth = 0;
      let start = 0;
      for (let i = 0; i < boxShadow.length; i += 1) {
        const ch = boxShadow[i];
        if (ch === '(') depth += 1;
        else if (ch === ')') depth = Math.max(0, depth - 1);
        else if (ch === ',' && depth === 0) {
          parts.push(boxShadow.slice(start, i));
          start = i + 1;
        }
      }
      parts.push(boxShadow.slice(start));

      for (const raw of parts) {
        const part = raw.trim();
        if (!part || part.includes('inset')) continue;
        // Strip color functions and hex tokens so we only inspect length tokens.
        const stripped = part
          .replace(/[a-z-]+\([^)]*\)/gi, ' ')
          .replace(/#[0-9a-f]{3,8}/gi, ' ');
        const lengths = [...stripped.matchAll(/(-?\d*\.?\d+)(px|rem|em)?/g)].map((m) => Number(m[1]));
        if (lengths.length >= 2) {
          const offsetX = lengths[0] ?? 0;
          const offsetY = lengths[1] ?? 0;
          if (Math.abs(offsetX) >= 0.5 || Math.abs(offsetY) >= 0.5) {
            return true;
          }
        }
      }
      return false;
    };

    // Resolve `--ds-border-strong` to a computed RGB string via a temporary probe element.
    let strongBorderRgb = '';
    const strongVar = getComputedStyle(document.documentElement).getPropertyValue('--ds-border-strong').trim();
    if (strongVar) {
      const probe = document.createElement('div');
      probe.style.display = 'none';
      probe.style.borderColor = 'var(--ds-border-strong)';
      document.body.appendChild(probe);
      strongBorderRgb = getComputedStyle(probe).borderTopColor;
      probe.remove();
    }

    let strongElements = 0;
    let framedElements = 0;
    let offsetShadowElements = 0;
    let uppercaseLabels = 0;

    const elements = document.body.querySelectorAll('*');
    for (const node of elements) {
      if (!(node instanceof HTMLElement)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (viewportOnly && (rect.bottom <= 0 || rect.right <= 0 || rect.top >= window.innerHeight || rect.left >= window.innerWidth)) {
        continue;
      }

      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        continue;
      }

      const bwTop = parseFloat(style.borderTopWidth) || 0;
      const bwRight = parseFloat(style.borderRightWidth) || 0;
      const bwBottom = parseFloat(style.borderBottomWidth) || 0;
      const bwLeft = parseFloat(style.borderLeftWidth) || 0;

      const isFramed =
        bwTop >= 1 &&
        bwRight >= 1 &&
        bwBottom >= 1 &&
        bwLeft >= 1 &&
        style.borderTopStyle !== 'none' &&
        style.borderTopStyle !== 'hidden' &&
        style.borderRightStyle !== 'none' &&
        style.borderRightStyle !== 'hidden' &&
        style.borderBottomStyle !== 'none' &&
        style.borderBottomStyle !== 'hidden' &&
        style.borderLeftStyle !== 'none' &&
        style.borderLeftStyle !== 'hidden' &&
        !isTransparent(style.borderTopColor) &&
        !isTransparent(style.borderRightColor) &&
        !isTransparent(style.borderBottomColor) &&
        !isTransparent(style.borderLeftColor);

      const hasOffsetShadow = hasNonZeroOffsetShadow(style.boxShadow);

      if (isFramed) framedElements += 1;
      if (hasOffsetShadow) offsetShadowElements += 1;

      const ownWeight = node.getAttribute('data-weight');
      if (ownWeight === 'strong') {
        strongElements += 1;
      } else if (isFramed || hasOffsetShadow) {
        const nearest = node.closest('[data-weight]')?.getAttribute('data-weight');
        if (nearest === 'strong') {
          strongElements += 1;
        } else if (nearest !== 'quiet') {
          const minBorderWidth = Math.min(bwTop, bwRight, bwBottom, bwLeft);
          const matchesStrongBorder = Boolean(strongBorderRgb) && style.borderTopColor === strongBorderRgb;
          if (hasOffsetShadow || (isFramed && (minBorderWidth >= 2 || matchesStrongBorder))) {
            strongElements += 1;
          }
        }
      }

      // Check direct text nodes so nested spans don't double-count the same label.
      let directText = '';
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent) {
          directText += child.textContent;
        }
      }
      const trimmed = directText.trim();
      if (trimmed.length > 0 && /[A-Za-z]/.test(trimmed)) {
        const isCssUpper = style.textTransform === 'uppercase';
        const isLiteralUpper =
          trimmed.length <= 48 &&
          (trimmed.match(/[A-Za-z]/g)?.length ?? 0) >= 2 &&
          trimmed === trimmed.toUpperCase() &&
          trimmed !== trimmed.toLowerCase();
        if (isCssUpper || isLiteralUpper) {
          uppercaseLabels += 1;
        }
      }
    }

    return {
      strongElements,
      framedElements,
      offsetShadowElements,
      uppercaseLabels,
    };
  }, !fullPage);
}

/**
 * Measure horizontal control/label row alignment directly from the rendered DOM.
 *
 * Scans horizontal flex rows and toolbars for interactive controls and labels
 * sitting on the same visual line (buttons, inputs, selects, search fields,
 * badges, labels), recording each item's border-box height and vertical centre
 * plus per-row height and centre spreads in CSS px. Data only — never fails.
 */
export async function measureDomAlignment(page: Page): Promise<AlignmentSummary> {
  return page.evaluate((thresholdPx: number) => {
    const round1 = (n: number) => Math.round(n * 10) / 10;

    const CONTROL_SELECTOR =
      'button, input, select, textarea, a, [role="button"], [role="combobox"], [role="tab"], [role="switch"], [role="searchbox"], [data-slot="badge"], [data-slot="tag"], [data-slot="button"], [data-slot="input"], [data-slot="select"], [data-slot="id-chip"], [data-slot="severity-badge"], [data-slot="freshness-indicator"]';

    const isVisible = (el: HTMLElement): DOMRect | null => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        return null;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return rect;
    };

    const segmentFor = (el: HTMLElement): string => {
      const tag = el.tagName.toLowerCase();
      if (el.id) return `#${el.id}`;
      const slot = el.getAttribute('data-slot');
      if (slot) return `${tag}[data-slot="${slot}"]`;
      const role = el.getAttribute('role');
      if (role) return `${tag}[role="${role}"]`;
      const aria = el.getAttribute('aria-label');
      if (aria && aria.length <= 32) return `${tag}[aria-label="${aria.replaceAll('"', '\\"')}"]`;
      const parent = el.parentElement;
      if (parent) {
        const sameTag = [...parent.children].filter((c) => c.tagName === el.tagName);
        if (sameTag.length > 1) {
          return `${tag}:nth-of-type(${sameTag.indexOf(el) + 1})`;
        }
      }
      return tag;
    };

    const buildSelector = (el: HTMLElement): string => {
      const parts: string[] = [];
      let cur: HTMLElement | null = el;
      for (let depth = 0; cur && cur !== document.body && depth < 4; depth += 1) {
        const seg = segmentFor(cur);
        parts.unshift(seg);
        if (
          cur.id ||
          cur.hasAttribute('data-slot') ||
          cur.tagName === 'HEADER' ||
          cur.tagName === 'NAV' ||
          cur.tagName === 'MAIN' ||
          cur.tagName === 'SECTION'
        ) {
          break;
        }
        cur = cur.parentElement;
      }
      return parts.join(' > ');
    };

    const labelFor = (el: HTMLElement): string => {
      const tag = el.tagName.toLowerCase();
      const slot = el.getAttribute('data-slot');
      const aria = el.getAttribute('aria-label');
      const placeholder = el.getAttribute('placeholder');
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      const snippet = (aria || placeholder || text).slice(0, 24);
      const base = slot ? `${tag}[${slot}]` : tag;
      return snippet ? `${base} "${snippet}"` : base;
    };

    const isInteractiveControl = (el: HTMLElement, rect: DOMRect): boolean => {
      if (rect.height > 72) return false;
      if (el.matches(CONTROL_SELECTOR)) return true;
      // Tight wrapper around a single input/select/searchbox/button (e.g. search field with icon).
      const inner = el.querySelector('input, select, textarea, [role="combobox"], [role="searchbox"], button');
      if (inner && rect.height <= 64 && el.querySelectorAll('button, input, select, textarea').length <= 2) {
        return true;
      }
      return false;
    };

    const isInlineLabel = (el: HTMLElement, rect: DOMRect): boolean => {
      if (rect.height > 48) return false;
      const tag = el.tagName;
      if (tag === 'LABEL') return true;
      if (tag === 'SPAN' || tag === 'P' || tag === 'DIV' || /^H[1-6]$/.test(tag)) {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text.length > 0 && text.length <= 64 && el.children.length <= 2) {
          return true;
        }
      }
      return false;
    };

    interface Candidate {
      el: HTMLElement;
      rect: DOMRect;
      centerY: number;
      interactive: boolean;
    }

    const measuredRows: AlignmentRowMeasurement[] = [];
    const seenLineKeys = new Set<string>();

    const allElements = document.body.querySelectorAll('*');
    for (const node of allElements) {
      if (!(node instanceof HTMLElement)) continue;
      const containerRect = isVisible(node);
      if (!containerRect) continue;

      const style = getComputedStyle(node);
      const isHorizontalFlex =
        (style.display === 'flex' || style.display === 'inline-flex') &&
        (style.flexDirection === 'row' || style.flexDirection === 'row-reverse');
      const isToolbar =
        node.getAttribute('role') === 'toolbar' ||
        node.getAttribute('data-slot') === 'filter-bar' ||
        node.getAttribute('data-slot') === 'button-group';

      if (!isHorizontalFlex && !isToolbar) continue;

      // Collect direct visible children (unwrapping `display: contents` transparently).
      const directChildren: HTMLElement[] = [];
      for (const child of node.children) {
        if (!(child instanceof HTMLElement)) continue;
        if (getComputedStyle(child).display === 'contents') {
          for (const grand of child.children) {
            if (grand instanceof HTMLElement) directChildren.push(grand);
          }
        } else {
          directChildren.push(child);
        }
      }

      if (directChildren.length < 2) continue;

      const candidates: Candidate[] = [];
      for (const child of directChildren) {
        const rect = isVisible(child);
        if (!rect) continue;
        const interactive = isInteractiveControl(child, rect);
        if (interactive || isInlineLabel(child, rect)) {
          candidates.push({
            el: child,
            rect,
            centerY: rect.top + rect.height / 2,
            interactive,
          });
        }
      }

      if (candidates.length < 2) continue;

      // Cluster candidates onto horizontal visual lines (handles flex-wrap cleanly).
      const lines: Candidate[][] = [];
      for (const item of candidates) {
        let placed = false;
        for (const line of lines) {
          const lineTop = Math.min(...line.map((c) => c.rect.top));
          const lineBottom = Math.max(...line.map((c) => c.rect.bottom));
          const lineMaxH = Math.max(...line.map((c) => c.rect.height));
          const lineAvgCenter = line.reduce((s, c) => s + c.centerY, 0) / line.length;
          const overlap = Math.min(lineBottom, item.rect.bottom) - Math.max(lineTop, item.rect.top);
          if (overlap > 0 && Math.abs(item.centerY - lineAvgCenter) <= Math.max(lineMaxH, item.rect.height) * 0.75) {
            line.push(item);
            placed = true;
            break;
          }
        }
        if (!placed) lines.push([item]);
      }

      for (const line of lines) {
        if (line.length < 2) continue;
        // Require at least one interactive control on the line.
        if (!line.some((c) => c.interactive)) continue;

        line.sort((a, b) => a.rect.left - b.rect.left);

        const left = Math.min(...line.map((c) => c.rect.left));
        const top = Math.min(...line.map((c) => c.rect.top));
        const right = Math.max(...line.map((c) => c.rect.right));
        const bottom = Math.max(...line.map((c) => c.rect.bottom));

        // Deduplicate identical visual rows from tightly nested flex wrappers.
        const lineKey = `${Math.round(left)},${Math.round(top)},${Math.round(right)},${Math.round(bottom)}`;
        if (seenLineKeys.has(lineKey)) continue;
        seenLineKeys.add(lineKey);

        const heights = line.map((c) => c.rect.height);
        const centers = line.map((c) => c.centerY);
        const heightSpreadPx = round1(Math.max(...heights) - Math.min(...heights));
        const centerSpreadPx = round1(Math.max(...centers) - Math.min(...centers));

        measuredRows.push({
          selector: buildSelector(node),
          rect: {
            x: round1(left + window.scrollX),
            y: round1(top + window.scrollY),
            width: round1(right - left),
            height: round1(bottom - top),
          },
          heightSpreadPx,
          centerSpreadPx,
          items: line.map((c) => ({
            selector: buildSelector(c.el),
            label: labelFor(c.el),
            heightPx: round1(c.rect.height),
            centerYPx: round1(c.centerY),
          })),
        });
      }
    }

    measuredRows.sort(
      (a, b) =>
        Math.max(b.heightSpreadPx, b.centerSpreadPx) - Math.max(a.heightSpreadPx, a.centerSpreadPx) ||
        b.heightSpreadPx - a.heightSpreadPx ||
        b.centerSpreadPx - a.centerSpreadPx,
    );

    const misaligned = measuredRows.filter(
      (r) => r.heightSpreadPx > thresholdPx || r.centerSpreadPx > thresholdPx,
    );
    const maxHeightSpreadPx =
      measuredRows.length > 0 ? Math.max(...measuredRows.map((r) => r.heightSpreadPx)) : 0;
    const maxCenterSpreadPx =
      measuredRows.length > 0 ? Math.max(...measuredRows.map((r) => r.centerSpreadPx)) : 0;

    return {
      rowCount: measuredRows.length,
      misalignedRowCount: misaligned.length,
      maxHeightSpreadPx,
      maxCenterSpreadPx,
      worstRows: measuredRows.slice(0, Math.max(5, Math.min(12, misaligned.length))),
    };
  }, ALIGNMENT_SPREAD_THRESHOLD_PX);
}

const ALIGNMENT_OVERLAY_ATTR = 'data-compendium-align-overlay';

/** Draw non-intrusive outlines over misaligned rows (> 1px spread) for detail screenshots. */
async function applyAlignmentOverlays(page: Page, rows: readonly AlignmentRowMeasurement[]): Promise<void> {
  if (rows.length === 0) return;
  await page.evaluate(
    ({ items, attr }: { items: readonly AlignmentRowMeasurement[]; attr: string }) => {
      const root = document.createElement('div');
      root.setAttribute(attr, 'true');
      root.style.position = 'absolute';
      root.style.top = '0';
      root.style.left = '0';
      root.style.width = '0';
      root.style.height = '0';
      root.style.pointerEvents = 'none';
      root.style.zIndex = '2147483647';

      for (const row of items) {
        const box = document.createElement('div');
        box.style.position = 'absolute';
        box.style.left = `${Math.max(0, row.rect.x - 2)}px`;
        box.style.top = `${Math.max(0, row.rect.y - 2)}px`;
        box.style.width = `${row.rect.width + 4}px`;
        box.style.height = `${row.rect.height + 4}px`;
        box.style.border = '2px dashed #dc2626';
        box.style.background = 'rgba(220, 38, 38, 0.06)';
        box.style.boxSizing = 'border-box';
        box.style.pointerEvents = 'none';

        const tag = document.createElement('span');
        tag.textContent = `Δh ${row.heightSpreadPx}px · Δy ${row.centerSpreadPx}px`;
        tag.style.position = 'absolute';
        tag.style.right = '0';
        tag.style.top = '-15px';
        tag.style.padding = '1px 4px';
        tag.style.background = '#dc2626';
        tag.style.color = '#ffffff';
        tag.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
        tag.style.fontSize = '9px';
        tag.style.fontWeight = '700';
        tag.style.lineHeight = '12px';
        tag.style.whiteSpace = 'nowrap';

        box.appendChild(tag);
        root.appendChild(box);
      }

      document.body.appendChild(root);
    },
    { items: rows, attr: ALIGNMENT_OVERLAY_ATTR },
  );
}

async function clearAlignmentOverlays(page: Page): Promise<void> {
  await page.evaluate((attr: string) => {
    document.querySelectorAll(`[${attr}]`).forEach((el) => el.remove());
  }, ALIGNMENT_OVERLAY_ATTR);
}

/**
 * Capture every requested `(sample, path, width, weight, level, variant)` plate
 * using a single Chromium browser instance, `workers` pages at a time.
 *
 * When `edition` is `'both'`, captures each page once, measures DOM facts once,
 * and writes both the full-resolution PNG (`plates/`) and—for default-path summary
 * plates—the compact 1x JPEG (`plates-summary/`).
 */
export async function captureAllPlates(browser: Browser, options: CaptureOptions): Promise<PlateRecord[]> {
  const wantDetail = options.edition === 'detail' || options.edition === 'both';
  const wantSummary = options.edition === 'summary' || options.edition === 'both';
  const wantReview = options.edition === 'review';
  const reviewDir = path.join(options.outDir, 'review');
  if (wantReview) {
    mkdirSync(path.join(reviewDir, 'plates'), { recursive: true });
    mkdirSync(path.join(reviewDir, 'inventory'), { recursive: true });
    mkdirSync(path.join(reviewDir, 'pixels'), { recursive: true });
    mkdirSync(path.join(reviewDir, 'skeleton'), { recursive: true });
  }

  const platesDir = path.join(options.outDir, 'plates');
  const summaryPlatesDir = path.join(options.outDir, 'plates-summary');
  if (wantDetail) mkdirSync(platesDir, { recursive: true });
  if (wantSummary) mkdirSync(summaryPlatesDir, { recursive: true });

  const sampleMeta = new Map(SAMPLES.map((s) => [s.slug, s]));
  const records: PlateRecord[] = [];

  // Summary edition only includes phone when single-variant, single-weight (or when desktop wasn't requested).
  const summaryIncludesPhone =
    !options.widths.includes('desktop') || (options.variants.length === 1 && options.weights.length === 1);
  const widthsToCapture =
    options.edition === 'summary' && !summaryIncludesPhone
      ? options.widths.filter((w) => w === 'desktop')
      : options.widths;

  const capturePlate = async (page: Page, plate: Plate): Promise<void> => {
    const { slug, title, path: p, level, variant, weight, widthId, isSummaryPlate } = plate;
    const preset = WIDTH_PRESETS[widthId];
    const weightNoOp = !variant.meta.weightSupported;
    const baseName = `${safeSegment(variant.meta.id)}--${slug}--${p.id}--${level}--${widthId}--${weight}`;
    const detailFile = `${baseName}.png`;
    const summaryFile = `${baseName}.jpg`;
    const url = buildSampleUrl(variant.origin, slug, level, weight);

    const record: PlateRecord = {
      variantId: variant.meta.id,
      sample: slug,
      sampleTitle: title,
      pathId: p.id,
      pathLabel: p.label,
      level,
      widthId,
      viewportWidth: preset.width,
      viewportHeight: preset.height,
      weight,
      weightNoOp,
    };

    try {
      const response = await page.goto(url, { waitUntil: 'load' });
      // A commit without this sample serves its 404 page: that is an absent
      // view, not a plate to compare.
      if (response?.status() === 404) {
        record.absent = true;
        records.push(record);
        return;
      }
      await settlePage(page);
      // A source that lacks the level falls back to another one in its
      // init script; a plate labelled with a level it does not show is
      // worse than no plate.
      const rendered = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      if (rendered !== level) {
        throw new Error(`rendered data-theme ${JSON.stringify(rendered)}, not the requested ${JSON.stringify(level)}`);
      }
      if (p.drive) {
        await p.drive(page);
        await settlePage(page);
      }
      record.facts = { ...(await measureDomFacts(page, p.fullPage ?? false)), strength: await measureStrength(page), shape: await measureShape(page, p.fullPage ?? false) };
      record.alignment = await measureDomAlignment(page);

      if (wantReview) {
        // Inventory and image come from the same settled page, before any overlay is drawn.
        const inventory = await measureDomInventory(page, p.fullPage ?? false);
        writeFileSync(path.join(reviewDir, 'inventory', `${baseName}.json`), JSON.stringify(inventory));
        record.inventoryPath = path.posix.join('review', 'inventory', `${baseName}.json`);
        await page.screenshot({
          path: path.join(reviewDir, 'plates', summaryFile),
          type: 'jpeg',
          quality: 85,
          scale: 'css',
          fullPage: p.fullPage ?? false,
          animations: 'disabled',
        });
        record.reviewImagePath = path.posix.join('review', 'plates', summaryFile);
        // Lossless, for the pixel detectors: a JPEG's own artefacts would read as change.
        await page.screenshot({
          path: path.join(reviewDir, 'pixels', detailFile),
          type: 'png',
          scale: 'css',
          fullPage: p.fullPage ?? false,
          animations: 'disabled',
        });
        record.pixelPath = path.posix.join('review', 'pixels', detailFile);
        // The same view with its content taken away: the framing alone (skeleton.ts).
        await captureSkeleton(page, { path: path.join(reviewDir, 'skeleton', detailFile), fullPage: p.fullPage ?? false });
        record.skeletonPath = path.posix.join('review', 'skeleton', detailFile);
      }

      if (isSummaryPlate) {
        await page.screenshot({
          path: path.join(summaryPlatesDir, summaryFile),
          type: 'jpeg',
          quality: 75,
          scale: 'css',
          fullPage: p.fullPage ?? false,
          animations: 'disabled',
        });
        record.summaryImagePath = path.posix.join('plates-summary', summaryFile);
      }

      if (wantDetail) {
        const misalignedRows = record.alignment.worstRows.filter(
          (r) =>
            r.heightSpreadPx > ALIGNMENT_SPREAD_THRESHOLD_PX ||
            r.centerSpreadPx > ALIGNMENT_SPREAD_THRESHOLD_PX,
        );
        try {
          if (misalignedRows.length > 0) {
            await applyAlignmentOverlays(page, misalignedRows);
          }
          await page.screenshot({
            path: path.join(platesDir, detailFile),
            fullPage: p.fullPage ?? false,
            animations: 'disabled',
          });
          record.imagePath = path.posix.join('plates', detailFile);
        } finally {
          if (misalignedRows.length > 0) {
            await clearAlignmentOverlays(page);
          }
        }
      }
    } catch (error) {
      record.error = error instanceof Error ? error.message.split('\n')[0] : String(error);
    }
    records.push(record);
  };

  for (const widthId of widthsToCapture) {
    const preset = WIDTH_PRESETS[widthId];
    const queue: Plate[] = [];
    for (const slug of options.samples) {
      const otherTitle = options.otherSamples?.get(slug);
      const meta = sampleMeta.get(slug) ?? (otherTitle === undefined ? undefined : { title: otherTitle });
      if (!meta) throw new Error(`Unknown sample slug "${slug}"`);
      const allPaths = sampleMeta.has(slug) ? pathsForSample(slug) : [OTHER_SAMPLE_PATH];
      const paths = options.edition === 'summary' || wantReview ? allPaths.filter((p) => p.id === 'default') : allPaths;

      for (const p of paths) {
        const isSummaryPlate =
          wantSummary &&
          p.id === 'default' &&
          (widthId === 'desktop' || (widthId === 'phone' && summaryIncludesPhone));

        for (const weight of options.weights) {
          for (const level of options.levels) {
            for (const variant of options.variants) {
              queue.push({ slug, title: meta.title, path: p, level, variant, weight, widthId, isSummaryPlate });
            }
          }
        }
      }
    }

    // One context and page per worker and viewport width, reused for every plate it
    // takes, so a run never holds more than `workers` contexts. Records arrive in
    // whatever order the workers finish; the sort below restores the order.
    const workers = Math.min(options.workers ?? 1, queue.length);
    await Promise.all(
      Array.from({ length: workers }, async () => {
        const context = await browser.newContext({
          viewport: { width: preset.width, height: preset.height },
          deviceScaleFactor: 2,
          reducedMotion: 'reduce',
        });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(10_000);
          for (let plate = queue.shift(); plate; plate = queue.shift()) await capturePlate(page, plate);
        } finally {
          await context.close();
        }
      }),
    );
  }

  // Reorder records into sample -> path -> width -> weight -> level -> variant order
  // so the compendium groups by sample/path rather than dumping all desktop before phone.
  const sampleIdx = new Map(options.samples.map((s, i) => [s, i]));
  const widthIdx = new Map(options.widths.map((w, i) => [w, i]));
  const weightIdx = new Map(options.weights.map((w, i) => [w, i]));
  const levelIdx = new Map(options.levels.map((l, i) => [l, i]));
  const variantIdx = new Map(options.variants.map((v, i) => [v.meta.id, i]));
  const pathIdx = new Map<string, number>();
  for (const slug of options.samples) {
    pathsForSample(slug).forEach((p, i) => pathIdx.set(`${slug}\0${p.id}`, i));
  }

  records.sort((a, b) => {
    return (
      (sampleIdx.get(a.sample) ?? 0) - (sampleIdx.get(b.sample) ?? 0) ||
      (pathIdx.get(`${a.sample}\0${a.pathId}`) ?? 0) - (pathIdx.get(`${b.sample}\0${b.pathId}`) ?? 0) ||
      (widthIdx.get(a.widthId) ?? 0) - (widthIdx.get(b.widthId) ?? 0) ||
      (weightIdx.get(a.weight) ?? 0) - (weightIdx.get(b.weight) ?? 0) ||
      (levelIdx.get(a.level) ?? 0) - (levelIdx.get(b.level) ?? 0) ||
      (variantIdx.get(a.variantId) ?? 0) - (variantIdx.get(b.variantId) ?? 0)
    );
  });

  return records;
}

/** Count PDF pages in a Chromium-generated PDF buffer. */
export function countPdfPages(bytes: Uint8Array): number {
  return (Buffer.from(bytes).toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

/** Print `htmlPath` to `pdfPath` as A4 using the already-open Chromium browser. */
export async function printCompendiumPdf(
  browser: Browser,
  htmlPath: string,
  pdfPath: string,
): Promise<{ pages: number }> {
  const page = await browser.newPage();
  try {
    await page.goto(new URL(`file://${path.resolve(htmlPath)}`).href, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    await settlePage(page);
    const bytes = await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    return { pages: countPdfPages(bytes) };
  } finally {
    await page.close();
  }
}
