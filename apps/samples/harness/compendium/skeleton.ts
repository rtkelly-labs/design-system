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
*::placeholder, *::marker { color: transparent !important; }
img, svg, canvas, video, picture { visibility: hidden !important; }
[data-skel-clear~="t"] { border-top-color: transparent !important; }
[data-skel-clear~="r"] { border-right-color: transparent !important; }
[data-skel-clear~="b"] { border-bottom-color: transparent !important; }
[data-skel-clear~="l"] { border-left-color: transparent !important; }
html, body { background: #fff !important; }
`;

/**
 * Mark every border side that draws nothing — transparent, or the colour of a
 * zero-alpha token — so the skeleton leaves it clear. A transparent 2px border
 * holds a layout slot (an inactive nav entry, a bare button) but is not an edge
 * anyone sees; drawn black it would invent frames the page does not have.
 */
async function markClearSides(page: Page): Promise<void> {
  await page.evaluate(() => {
    const clear = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
    for (const el of document.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      const sides = (['Top', 'Right', 'Bottom', 'Left'] as const)
        .filter((s) => parseFloat(cs[`border${s}Width`]) > 0 && clear(cs[`border${s}Color`]))
        .map((s) => s[0]?.toLowerCase());
      if (sides.length) el.setAttribute('data-skel-clear', sides.join(' '));
    }
  });
}

/** Screenshot `page` as its skeleton, then restore it exactly as it was. */
export async function captureSkeleton(page: Page, options: { path: string; fullPage: boolean }): Promise<void> {
  await markClearSides(page);
  const style = await page.addStyleTag({ content: SKELETON_CSS });
  try {
    await page.screenshot({ path: options.path, type: 'png', scale: 'css', fullPage: options.fullPage, animations: 'disabled' });
  } finally {
    await style.evaluate((el) => (el as Element).remove());
    await page.evaluate(() => document.querySelectorAll('[data-skel-clear]').forEach((el) => el.removeAttribute('data-skel-clear')));
    // Taking the sheet away starts every `transition-colors` back from transparent. Wait for those
    // (CSS transitions only: an infinite animation never finishes), so a measurement that follows
    // reads the page as it rests, not mid-fade.
    await page.evaluate(() =>
      Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => undefined))),
    );
  }
}
