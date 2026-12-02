import { LEVELS, getThemeInitScript } from '@rtkelly-labs/design-system';

/**
 * The head script, run before first paint.
 *
 * Two URL parameters come first, because the judging harness loads each pane
 * from a different origin (one port per variant), so it cannot share a level
 * through `localStorage` and has to pin it per frame:
 *
 * - `?level=<level>` sets `data-theme` (and the mirrored class). `ThemeProvider`
 *   trusts an attribute that is already set over storage and the OS, so the
 *   pinned level survives hydration.
 * - `?embed=1` sets `data-embed`, which hides the sample bar.
 *
 * With no `level`, the package's own init script runs unchanged.
 */
export function initScript(): string {
  const levels = JSON.stringify(Object.keys(LEVELS));
  const fallback = getThemeInitScript({ defaultLevel: 'midnight' });
  return `(function(){var d=document.documentElement,p=new URLSearchParams(location.search);if(p.get('embed')==='1')d.setAttribute('data-embed','');var l=p.get('level');if(${levels}.indexOf(l)!==-1){d.setAttribute('data-theme',l);d.classList.add(l);return}${fallback}})();`;
}
