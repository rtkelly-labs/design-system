/**
 * How strong a view reads on its first screen, as area rather than counts.
 *
 * Counting framed or shadowed elements says how many there are, not how much of
 * the screen they take: one 4px rule across a top bar outweighs a dozen badges.
 * This sums, over what the viewport shows, in thousandths of its area:
 *
 * - `edge`: border drawn in the `border.strong` role (width × visible length),
 *   plus solid spread shadows used as borders;
 * - `shadow`: hard offset shadows (no blur), the offset band they paint;
 * - `fill`: ground filled with an accent or status colour (insets included),
 *   counted once where a child repeats its parent's fill;
 * - `type`: text 18px or larger, bold and upper case — the display voice;
 * - `lines`: every visible border, any colour or width — how much of the screen
 *   is rule. Quiet edges in quantity read as busy too (owner, 15 Dec).
 *
 * Roles, not hues: the same page measures the same on both Levels, though a
 * strong edge is ~13:1 on Sketch and ~4:1 on Slate. `top` names the largest
 * contributors, so a number can be traced to what to soften. Data only.
 */
import type { Page } from 'playwright';

export interface StrengthContributor {
  /** Tag, `data-slot` and text, enough to find it. */
  label: string;
  /** Its weighted share, in thousandths of the first screen. */
  score: number;
  kind: 'edge' | 'shadow' | 'fill' | 'type';
}

export interface PlateStrength {
  edge: number;
  shadow: number;
  fill: number;
  type: number;
  lines: number;
  top: StrengthContributor[];
}

/** Fill and type are broad, so they count for less than the same area of edge or shadow. */
export const FILL_WEIGHT = 0.25;
export const TYPE_WEIGHT = 0.5;

/** The figure a view is ranked by: what the weight setting controls, edges and shadows. */
export const chromeOf = (s: PlateStrength): number => Math.round((s.edge + s.shadow) * 10) / 10;

export async function measureStrength(page: Page): Promise<PlateStrength> {
  return page.evaluate(
    ({ fillWeight, typeWeight }) => {
      const vw = innerWidth;
      const vh = innerHeight;
      const area = vw * vh;
      const probe = (v: string) => {
        const d = document.createElement('div');
        d.style.color = `var(${v})`;
        document.body.appendChild(d);
        const c = getComputedStyle(d).color;
        d.remove();
        return c;
      };
      const strongColour = probe('--ds-border-strong');
      const loud = new Set(
        ['accent-primary', 'accent-secondary', 'accent-tertiary', 'intent-danger', 'intent-warning', 'intent-success', 'intent-info'].map((r) =>
          probe(`--ds-${r}`),
        ),
      );
      const label = (el: Element) => {
        const slot = el.getAttribute('data-slot');
        const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32);
        return `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ''}${text ? ` "${text}"` : ''}`;
      };
      const SIDES = ['Top', 'Bottom', 'Left', 'Right'] as const;
      let edge = 0;
      let shadow = 0;
      let fill = 0;
      let type = 0;
      let lines = 0;
      const all: { label: string; score: number; kind: 'edge' | 'shadow' | 'fill' | 'type' }[] = [];

      // What of an element the screenshot shows: its box cut by the viewport and by every ancestor
      // that clips (a scrolling list's rules above its scroll position are not on screen).
      const visible = (el: Element, r: DOMRect) => {
        let left = Math.max(r.left, 0), top = Math.max(r.top, 0), right = Math.min(r.right, vw), bottom = Math.min(r.bottom, vh);
        for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
          const acs = getComputedStyle(a);
          const clipX = acs.overflowX !== 'visible', clipY = acs.overflowY !== 'visible';
          // `display: contents` has no box, so its overflow hides nothing, and its empty rectangle would hide everything.
          if (acs.display === 'contents' || (!clipX && !clipY)) continue;
          const ar = a.getBoundingClientRect();
          if (clipX) { left = Math.max(left, ar.left); right = Math.min(right, ar.right); }
          if (clipY) { top = Math.max(top, ar.top); bottom = Math.min(bottom, ar.bottom); }
        }
        return { left, top, right, bottom };
      };

      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const v = visible(el, r);
        const w = v.right - v.left;
        const h = v.bottom - v.top;
        if (w <= 0 || h <= 0) continue;
        // A side counts only where it is itself on screen: a frame running past the bottom edge
        // has no bottom border in the screenshot.
        const shown = { Top: r.top >= v.top && r.top < v.bottom, Bottom: r.bottom > v.top && r.bottom <= v.bottom, Left: r.left >= v.left && r.left < v.right, Right: r.right > v.left && r.right <= v.right };
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.opacity === '0') continue;

        let e = 0;
        for (const side of SIDES) {
          const width = parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`));
          const style = cs.getPropertyValue(`border-${side.toLowerCase()}-style`);
          const colour = cs.getPropertyValue(`border-${side.toLowerCase()}-color`);
          if (!shown[side] || !(width > 0) || style === 'none' || style === 'hidden' || colour === 'transparent' || /,\s*0\)$/.test(colour)) continue;
          const ink = width * (side === 'Top' || side === 'Bottom' ? w : h);
          lines += ink;
          if (colour === strongColour) e += ink;
        }
        let s = 0;
        let f = 0;
        if (cs.boxShadow !== 'none') {
          for (const part of cs.boxShadow.split(/,(?![^(]*\))/)) {
            const [dx = 0, dy = 0, blur = 0, spread = 0] = (part.match(/-?[\d.]+px/g) || []).map(parseFloat);
            if (/inset/.test(part)) f += Math.abs(dx) * h + Math.abs(dy) * w;
            else if (blur === 0 && (dx || dy)) s += Math.abs(dx) * h + Math.abs(dy) * w + Math.abs(dx * dy);
            else if (blur === 0 && spread > 0) e += spread * 2 * (w + h);
          }
        }
        const bg = cs.backgroundColor;
        if (loud.has(bg) && (!el.parentElement || getComputedStyle(el.parentElement).backgroundColor !== bg)) f += w * h;
        let t = 0;
        if (parseInt(cs.fontWeight, 10) >= 700 && parseFloat(cs.fontSize) >= 18 && cs.textTransform === 'uppercase') {
          for (const n of el.childNodes) {
            if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            for (const q of range.getClientRects()) {
              t += Math.max(0, Math.min(q.right, vw) - Math.max(q.left, 0)) * Math.max(0, Math.min(q.bottom, vh) - Math.max(q.top, 0));
            }
          }
        }
        edge += e;
        shadow += s;
        fill += f;
        type += t;
        const parts = { edge: e, shadow: s, fill: f * fillWeight, type: t * typeWeight };
        const score = parts.edge + parts.shadow + parts.fill + parts.type;
        if (score > 0) {
          const kind = (Object.keys(parts) as (keyof typeof parts)[]).reduce((a, b) => (parts[b] > parts[a] ? b : a));
          all.push({ label: label(el), score, kind });
        }
      }
      const pm = (v: number) => Math.round((v / area) * 10000) / 10;
      all.sort((a, b) => b.score - a.score);
      return {
        edge: pm(edge),
        shadow: pm(shadow),
        fill: pm(fill),
        type: pm(type),
        lines: pm(lines),
        top: all.slice(0, 5).map((c) => ({ ...c, score: pm(c.score) })),
      };
    },
    { fillWeight: FILL_WEIGHT, typeWeight: TYPE_WEIGHT },
  );
}
