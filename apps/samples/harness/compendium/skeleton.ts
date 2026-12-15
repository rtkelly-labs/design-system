/**
 * The skeleton: a view with its content taken away, so only its framing is left.
 *
 * Every border keeps its real width and is drawn black; text, fills, shadows,
 * outlines and images are hidden. What remains is the page's structure as
 * lines — frames inside frames, rules that stop short, controls of different
 * heights in one row, edges that do not line up. Those are shaping problems a
 * rendered page hides under its content and colour, and the reason the owner
 * shapes a page from its skeleton first (15 Dec 2026).
 *
 * Evidence, like every plate: captured per view beside the render, compared
 * side by side in the review. Data only, never a gate.
 */
import type { Page } from 'playwright';

export const SKELETON_CSS = `
*, *::before, *::after {
  color: transparent !important; background: transparent !important;
  box-shadow: none !important; text-shadow: none !important; outline: none !important;
  caret-color: transparent !important; text-decoration-color: transparent !important;
  border-color: #000 !important;
}
img, svg, canvas, video, picture { visibility: hidden !important; }
html, body { background: #fff !important; }
`;

/** Screenshot `page` as its skeleton, then restore it exactly as it was. */
export async function captureSkeleton(page: Page, options: { path: string; fullPage: boolean }): Promise<void> {
  const style = await page.addStyleTag({ content: SKELETON_CSS });
  try {
    await page.screenshot({ path: options.path, type: 'png', scale: 'css', fullPage: options.fullPage, animations: 'disabled' });
  } finally {
    await style.evaluate((el) => (el as Element).remove());
  }
}
