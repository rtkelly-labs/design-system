/**
 * Pixel measures, run beside the inventory diff on the same pair of lossless
 * renders, so they can be scored against each other. Each one is what an
 * existing tool counts, reimplemented here so the harness takes no dependency
 * (checked against the tools on the same renders):
 *
 * - `yiq` (0.2): Playwright's comparator and the package's PR evidence today,
 *   pixelmatch's YIQ distance at threshold 0.2 without its anti-aliasing
 *   allowance. Passes hue swaps at similar luminance: the #497 miss.
 * - `yiq01` (0.1): odiff's default, and pixelmatch's up to version 7 (pixelmatch 8
 *   replaced YIQ with an OKLab distance; Playwright 1.62 still bundles the YIQ one).
 * - `deltaE`: CIE76 distance in Lab, from one just-noticeable step (2.3).
 * - `de2000`: CIEDE2000 from the same step: looks-same's default. CIE76
 *   overstates differences between saturated colours; CIEDE2000 corrects it.
 *
 * `outside` is what the inventory cannot account for: the share of deltaE
 * pixels that fall outside every box the inventory diff reported. A view whose
 * pixels changed where no element changed is a blind spot (a pseudo-element, an
 * SVG, an image, a text edit), measured rather than assumed absent.
 *
 * Shares are of the larger image's area; where the two differ in size, the
 * area only one of them covers counts as changed for every measure.
 */
import type { Rgba } from './png.ts';

/** pixelmatch's ceiling on the YIQ distance, 35215, scaled by threshold². */
export const YIQ_THRESHOLD = 0.2;
const YIQ_MAX = 35215 * YIQ_THRESHOLD * YIQ_THRESHOLD;
const YIQ01_MAX = 35215 * 0.1 * 0.1;
/** One just-noticeable difference, for both ΔE formulas. */
export const DELTA_E_JND = 2.3;

export const PIXEL_MEASURES = ['yiq', 'yiq01', 'deltaE', 'de2000'] as const;
export type PixelMeasure = (typeof PIXEL_MEASURES)[number];

export type Box = readonly [x: number, y: number, w: number, h: number];

export interface PixelComparison {
  /** YIQ at 0.2. */
  yiq: number;
  /** YIQ at 0.1. */
  yiq01: number;
  /** CIE76. */
  deltaE: number;
  /** CIEDE2000. */
  de2000: number;
  /** Share of the deltaE pixels outside every given box (0 when none changed). */
  outside: number;
  /** deltaE pixels' bounding box, for drawing; null when none changed. */
  extent: Box | null;
}

export interface PixelMasks {
  width: number;
  height: number;
  /** One byte per pixel: bit 0 yiq, 1 yiq01, 2 deltaE, 3 de2000. */
  bits: Uint8Array;
}

export const MEASURE_BIT: Record<PixelMeasure, number> = { yiq: 1, yiq01: 2, deltaE: 4, de2000: 8 };

const round = (n: number) => Math.round(n * 1e6) / 1e6;

function yiqDelta(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const y = (r1 - r2) * 0.29889531 + (g1 - g2) * 0.58662247 + (b1 - b2) * 0.11448223;
  const i = (r1 - r2) * 0.59597799 - (g1 - g2) * 0.2741761 - (b1 - b2) * 0.32180189;
  const q = (r1 - r2) * 0.21147017 - (g1 - g2) * 0.52261711 + (b1 - b2) * 0.31114694;
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
}

export type Lab = readonly [number, number, number];

const LAB_CACHE = new Map<number, Lab>();
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389) / 27 / 116 + 16 / 116);
export function lab(r: number, g: number, b: number): Lab {
  const key = (r << 16) | (g << 8) | b;
  const hit = LAB_CACHE.get(key);
  if (hit) return hit;
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  const out = [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
  if (LAB_CACHE.size < 200_000) LAB_CACHE.set(key, out);
  return out;
}

export function deltaE(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  if (r1 === r2 && g1 === g2 && b1 === b2) return 0;
  const a = lab(r1, g1, b1);
  const b = lab(r2, g2, b2);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const RAD = Math.PI / 180;
const POW25_7 = 25 ** 7;

/** CIEDE2000 between two Lab colours (Sharma, Wu and Dalal 2005), kL = kC = kH = 1. */
export function deltaE2000Lab([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar7 = ((C1 + C2) / 2) ** 7;
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + POW25_7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hue = (b: number, a: number) => {
    if (a === 0 && b === 0) return 0;
    const h = Math.atan2(b, a) / RAD;
    return h < 0 ? h + 360 : h;
  };
  const h1p = hue(b1, a1p);
  const h2p = hue(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * RAD);
  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbp /= 2;
    else hbp = h1p + h2p < 360 ? (hbp + 360) / 2 : (hbp - 360) / 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hbp - 30) * RAD) +
    0.24 * Math.cos(2 * hbp * RAD) +
    0.32 * Math.cos((3 * hbp + 6) * RAD) -
    0.2 * Math.cos((4 * hbp - 63) * RAD);
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Cbp7 = Cbp ** 7;
  const Rc = 2 * Math.sqrt(Cbp7 / (Cbp7 + POW25_7));
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(2 * dTheta * RAD) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

const DE2000_CACHE = new Map<string, number>();
function deltaE2000(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const key = `${(r1 << 16) | (g1 << 8) | b1},${(r2 << 16) | (g2 << 8) | b2}`;
  const hit = DE2000_CACHE.get(key);
  if (hit !== undefined) return hit;
  const d = deltaE2000Lab(lab(r1, g1, b1), lab(r2, g2, b2));
  if (DE2000_CACHE.size < 500_000) DE2000_CACHE.set(key, d);
  return d;
}

export function comparePixels(root: Rgba, candidate: Rgba, boxes: readonly Box[] = [], options: { masks?: boolean } = {}): PixelComparison & { masks?: PixelMasks } {
  const width = Math.max(root.width, candidate.width);
  const height = Math.max(root.height, candidate.height);
  const total = width * height;
  if (total === 0) return { yiq: 0, yiq01: 0, deltaE: 0, de2000: 0, outside: 0, extent: null };

  // A per-row mask of the boxes, so "outside" costs one lookup per pixel.
  const covered = new Uint8Array(total);
  for (const [bx, by, bw, bh] of boxes) {
    const x0 = Math.max(0, Math.floor(bx));
    const y0 = Math.max(0, Math.floor(by));
    const x1 = Math.min(width, Math.ceil(bx + bw));
    const y1 = Math.min(height, Math.ceil(by + bh));
    for (let y = y0; y < y1; y += 1) covered.fill(1, y * width + x0, y * width + Math.max(x0, x1));
  }
  const bits = options.masks ? new Uint8Array(total) : null;

  let yiq = 0;
  let yiq01 = 0;
  let de = 0;
  let de2k = 0;
  let outside = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inRoot = x < root.width && y < root.height;
      const inCand = x < candidate.width && y < candidate.height;
      let mask = 15;
      if (inRoot && inCand) {
        const i = (y * root.width + x) * 4;
        const j = (y * candidate.width + x) * 4;
        const r1 = root.data[i]!;
        const g1 = root.data[i + 1]!;
        const b1 = root.data[i + 2]!;
        const r2 = candidate.data[j]!;
        const g2 = candidate.data[j + 1]!;
        const b2 = candidate.data[j + 2]!;
        if (r1 === r2 && g1 === g2 && b1 === b2) continue;
        const dy = yiqDelta(r1, g1, b1, r2, g2, b2);
        mask = (dy > YIQ_MAX ? 1 : 0) | (dy > YIQ01_MAX ? 2 : 0);
        if (deltaE(r1, g1, b1, r2, g2, b2) > DELTA_E_JND) mask |= 4;
        if (deltaE2000(r1, g1, b1, r2, g2, b2) > DELTA_E_JND) mask |= 8;
      }
      if (mask === 0) continue;
      if (bits) bits[y * width + x] = mask;
      if (mask & 1) yiq += 1;
      if (mask & 2) yiq01 += 1;
      if (mask & 8) de2k += 1;
      if (mask & 4) {
        de += 1;
        if (!covered[y * width + x]) outside += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  const result: PixelComparison & { masks?: PixelMasks } = {
    yiq: round(yiq / total),
    yiq01: round(yiq01 / total),
    deltaE: round(de / total),
    de2000: round(de2k / total),
    outside: de === 0 ? 0 : round(outside / de),
    extent: maxX < 0 ? null : [minX, minY, maxX - minX + 1, maxY - minY + 1],
  };
  if (bits) result.masks = { width, height, bits };
  return result;
}

/**
 * One measure's changed pixels as an overlay: opaque magenta where it counted,
 * transparent elsewhere, each changed pixel grown by one so a hairline survives
 * being drawn at half size.
 */
export function maskOverlay(masks: PixelMasks, measure: PixelMeasure): Uint8Array {
  const { width, height, bits } = masks;
  const bit = MEASURE_BIT[measure];
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!(bits[y * width + x]! & bit)) continue;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          out.set([236, 0, 140, 210], (yy * width + xx) * 4);
        }
      }
    }
  }
  return out;
}
