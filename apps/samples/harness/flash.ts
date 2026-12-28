/**
 * Whether a clip flashes more than people can safely watch.
 *
 * WCAG 2.3.1 allows three flashes in any second. A flash is a pair of opposing
 * changes of a tenth or more in relative luminance, where the darker side is
 * under 0.8, over about a quarter of the picture. This counts them for each
 * cell of a small copy of the clip. It does not look for saturated red, which
 * has a rule of its own.
 */

export const FLASH_WIDTH = 36;
export const FLASH_HEIGHT = 36;
const CELLS = FLASH_WIDTH * FLASH_HEIGHT;
export const MOST_FLASHES = 3;
const AREA = 0.25;

const linear = (byte: number): number => {
  const v = byte / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** The most flashes that a quarter of the picture shares in any one second. `rgb` is every frame at the small size, in turn. */
export function mostFlashes(rgb: Uint8Array, fps: number): number {
  const frames = Math.floor(rgb.length / (CELLS * 3));
  const luminance = (frame: number, cell: number): number => {
    const at = (frame * CELLS + cell) * 3;
    return 0.2126 * linear(rgb[at]!) + 0.7152 * linear(rgb[at + 1]!) + 0.0722 * linear(rgb[at + 2]!);
  };
  /** For each cell, the frames on which it turned back the other way. */
  const turns = Array.from({ length: CELLS }, (_, cell) => {
    const found: number[] = [];
    let extreme = luminance(0, cell);
    let going = 0;
    for (let frame = 1; frame < frames; frame += 1) {
      const now = luminance(frame, cell);
      const way = Math.abs(now - extreme) >= 0.1 && Math.min(now, extreme) < 0.8 ? Math.sign(now - extreme) : 0;
      if (way !== 0 && way !== going) {
        found.push(frame);
        going = way;
        extreme = now;
      } else if (going === 0 ? way !== 0 : (now - extreme) * going > 0) {
        extreme = now;
      }
    }
    return found;
  });
  let most = 0;
  for (let from = 0; from < Math.max(1, frames - fps + 1); from += 1) {
    const flashes = turns.map((frames_) => Math.floor(frames_.filter((frame) => frame >= from && frame < from + fps).length / 2)).sort((a, b) => b - a);
    most = Math.max(most, flashes[Math.floor(CELLS * AREA)]!);
  }
  return most;
}
