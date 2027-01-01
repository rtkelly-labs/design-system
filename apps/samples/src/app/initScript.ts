import { LEVELS, getA11yInitScript, getThemeInitScript } from '@rtkelly-labs/design-system';
import { PAGE_DENSITY } from './pageDensity';

/**
 * The head script, run before first paint.
 *
 * Three URL parameters come first, because the judging harness and compendium
 * load each pane from a different origin (one port per variant), so they cannot
 * share state through `localStorage` and have to pin it per frame:
 *
 * - `?level=<level>` sets `data-theme` (and the mirrored class). `ThemeProvider`
 *   trusts an attribute that is already set over storage and the OS, so the
 *   pinned level survives hydration.
 * - `?weight=<strong|quiet>` sets `data-weight` on the document element for
 *   design-system sources that support molecule weight (PR #509); harmless
 *   no-op on sources that do not style `data-weight`.
 * - `?embed=1` sets `data-embed`, which takes the site away and leaves the sample.
 *   `?embed=window` does too, for a window of the desktop, whose title is above the page: see `SAID_ABOVE`.
 *
 * With no `level`, the package's own init script runs unchanged. The reader's
 * accessibility settings are applied either way.
 */
export function initScript(): string {
  const levels = JSON.stringify(Object.keys(LEVELS));
  const weights = JSON.stringify(['strong', 'quiet']);
  const fallback = getThemeInitScript({ defaultLevel: 'slate' });
  return `${getA11yInitScript({ pageDensity: PAGE_DENSITY })}(function(){var d=document.documentElement,p=new URLSearchParams(location.search);var e=p.get('embed');if(e==='1'||e==='window')d.setAttribute('data-embed',e==='1'?'':e);var w=p.get('weight');if(${weights}.indexOf(w)!==-1)d.setAttribute('data-weight',w);var l=p.get('level');if(${levels}.indexOf(l)!==-1){d.setAttribute('data-theme',l);d.classList.add(l);return}${fallback}})();`;
}
