/**
 * Two pixel detectors, run beside the inventory diff on the same pair of
 * lossless renders, so the three can be scored against each other:
 *
 * - `yiq`: the rule the package's visual suite and PR evidence use today
 *   (Playwright's comparator, pixelmatch's YIQ distance at threshold 0.2,
 *   without its anti-aliasing allowance). Known to pass hue swaps at similar
 *   luminance: the #497 miss.
 * - `deltaE`: CIE76 distance in Lab, counted from one just-noticeable
 *   difference (2.3). Sees hue as well as lightness.
 *
 * `outside` is what the inventory cannot account for: the share of deltaE
 * pixels that fall outside every box the inventory diff reported. A view whose
 * pixels moved where no element changed is a blind spot (a pseudo-element, an
 * SVG, an image, a text edit), measured rather than assumed absent.
 *
 * Shares are of the larger image's area; where the two differ in size, the
 * area only one of them covers counts as changed for both detectors.
 */
import type { Rgba } from './png.ts';

/** pixelmatch's ceiling on the YIQ distance, 35215, scaled by threshold². */
export const YIQ_THRESHOLD = 0.2;
const YIQ_MAX = 35215 * YIQ_THRESHOLD * YIQ_THRESHOLD;
/** One just-noticeable difference in CIE76. */
export const DELTA_E_JND = 2.3;

export type Box = readonly [x: number, y: number, w: number, h: number];

export interface PixelComparison {
  yiq: number;
  deltaE: number;
  /** Share of the deltaE pixels outside every given box (0 when none changed). */
  outside: number;
  /** Changed pixels' bounding box, for drawing; null when none changed. */
  extent: Box | null;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

function yiqDelta(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const y = (r1 - r2) * 0.29889531 + (g1 - g2) * 0.58662247 + (b1 - b2) * 0.11448223;
  const i = (r1 - r2) * 0.59597799 - (g1 - g2) * 0.2741761 - (b1 - b2) * 0.32180189;
  const q = (r1 - r2) * 0.21147017 - (g1 - g2) * 0.52261711 + (b1 - b2) * 0.31114694;
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
}

const LAB_CACHE = new Map<number, readonly [number, number, number]>();
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389) / 27 / 116 + 16 / 116);
function lab(r: number, g: number, b: number): readonly [number, number, number] {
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

export function comparePixels(root: Rgba, candidate: Rgba, boxes: readonly Box[] = []): PixelComparison {
  const width = Math.max(root.width, candidate.width);
  const height = Math.max(root.height, candidate.height);
  const total = width * height;
  if (total === 0) return { yiq: 0, deltaE: 0, outside: 0, extent: null };

  // A per-row mask of the boxes, so "outside" costs one lookup per pixel.
  const covered = new Uint8Array(total);
  for (const [bx, by, bw, bh] of boxes) {
    const x0 = Math.max(0, Math.floor(bx));
    const y0 = Math.max(0, Math.floor(by));
    const x1 = Math.min(width, Math.ceil(bx + bw));
    const y1 = Math.min(height, Math.ceil(by + bh));
    for (let y = y0; y < y1; y += 1) covered.fill(1, y * width + x0, y * width + Math.max(x0, x1));
  }

  let yiq = 0;
  let de = 0;
  let outside = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inRoot = x < root.width && y < root.height;
      const inCand = x < candidate.width && y < candidate.height;
      let changedYiq = true;
      let changedDe = true;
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
        changedYiq = yiqDelta(r1, g1, b1, r2, g2, b2) > YIQ_MAX;
        changedDe = deltaE(r1, g1, b1, r2, g2, b2) > DELTA_E_JND;
      }
      if (changedYiq) yiq += 1;
      if (changedDe) {
        de += 1;
        if (!covered[y * width + x]) outside += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return {
    yiq: round(yiq / total),
    deltaE: round(de / total),
    outside: de === 0 ? 0 : round(outside / de),
    extent: maxX < 0 ? null : [minX, minY, maxX - minX + 1, maxY - minY + 1],
  };
}
