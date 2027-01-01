/**
 * How well a view is shaped: the problems its skeleton shows, measured.
 *
 * The skeleton (`skeleton.ts`) shows a page as lines; this names what is wrong
 * with those lines, so a reviewer is pointed at it rather than hunting for it.
 * Four findings, each a box with a reason:
 *
 * - `offCentre`: a single line of text in a control, tab, badge or other
 *   bordered or filled box whose cap height is not centred in the box
 *   (more than 1.5px off). Centred by the caps, not the line box: fonts carry
 *   more room above or below their letters, so a centred line box can still
 *   read high or low.
 * - `crowded`: text within 3px of its box's inside edge — a label bunched
 *   against its frame or its fill.
 * - `cutOff`: text its box hides — clipped, or ellipsised — words the reader
 *   cannot finish. Sometimes meant (a long title in a table cell), so read
 *   it as where the page runs out of room rather than a fault.
 * - `nested`: a frame drawn within 16px of an enclosing frame on both sides
 *   of one axis — a box in a box (a card in a column), where one edge would do.
 * - `stacked`: three or more framed rows (48px or less) of one width stacked
 *   12px apart or closer — a list drawn as boxes, where rules or a fill would do.
 * - `steps`: two header rules that meet end to end but at different heights
 *   (2–32px apart) — a sidebar header and a main header that do not line up.
 * - `nearMiss`: two rules that almost line up, 1–4px apart and overlapping
 *   along their length — edges that look misaligned rather than distinct.
 *
 * Controls of different heights in one row are the existing `alignment`
 * measure, not repeated here. Evidence, never a gate.
 */
import type { Page } from 'playwright';

/** `[x, y, width, height, reason]` in CSS px of the capture. */
export type ShapeFinding = readonly [number, number, number, number, string];

export interface PlateShape {
  offCentre: ShapeFinding[];
  crowded: ShapeFinding[];
  cutOff: ShapeFinding[];
  nested: ShapeFinding[];
  nearMiss: ShapeFinding[];
  stacked: ShapeFinding[];
  steps: ShapeFinding[];
  /** Text boxes checked for centring, so a count of findings has a denominator. */
  checked: number;
  /** Every checked box's cap offset in px (+ low, − high), for the distribution. */
  offsets: number[];
}

export const SHAPE_KINDS = ['offCentre', 'crowded', 'cutOff', 'nested', 'stacked', 'nearMiss', 'steps'] as const;

/** Most findings kept per kind: enough to see a pattern, few enough to read. */
export const MAX_FINDINGS = 40;

export async function measureShape(page: Page, fullPage: boolean): Promise<PlateShape> {
  return page.evaluate(
    ({ fullPage, max }) => {
      const sx = scrollX;
      const sy = scrollY;
      const vw = innerWidth;
      const vh = innerHeight;
      const r1 = (n: number) => Math.round(n * 10) / 10;
      const inView = (r: DOMRect) =>
        r.width > 0 && r.height > 0 && (fullPage || (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw));
      const label = (el: Element) => {
        const slot = el.getAttribute('data-slot');
        const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
        return `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ''}${text ? ` "${text}"` : ''}`;
      };
      const seen = (cs: CSSStyleDeclaration) => cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
      const visible = (cs: CSSStyleDeclaration, side: 'Top' | 'Bottom' | 'Left' | 'Right') => {
        const w = parseFloat(cs[`border${side}Width`]);
        const c = cs[`border${side}Color`];
        return w >= 1 && cs[`border${side}Style`] !== 'none' && !/rgba\(.*, 0\)$/.test(c) && c !== 'transparent';
      };
      const filled = (cs: CSSStyleDeclaration) => {
        const c = cs.backgroundColor;
        return !(c === 'transparent' || /rgba\(.*, 0\)$/.test(c));
      };

      // Cap height per font, measured once.
      const canvas = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      const capOf = new Map<string, { cap: number; ascent: number; descent: number }>();
      const metrics = (cs: CSSStyleDeclaration) => {
        const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        let m = capOf.get(font);
        if (!m) {
          canvas.font = font;
          const t = canvas.measureText('H');
          m = { cap: t.actualBoundingBoxAscent, ascent: t.fontBoundingBoxAscent, descent: t.fontBoundingBoxDescent };
          capOf.set(font, m);
        }
        return m;
      };

      const offCentre: [number, number, number, number, string, number][] = [];
      const crowded: [number, number, number, number, string, number][] = [];
      const cutOff: [number, number, number, number, string, number][] = [];
      const nested: [number, number, number, number, string, number][] = [];
      const frames: { el: Element; r: DOMRect }[] = [];
      let checked = 0;
      const offsets: number[] = [];
      const vLines: { x: number; a: number; b: number; el: Element }[] = [];
      const hLines: { y: number; a: number; b: number; el: Element }[] = [];

      // What a scroll or clip container hides is not on screen: every rect is cut to its clipping ancestors.
      const clipOf = new Map<Element, DOMRect | null>();
      const clipFor = (el: Element): DOMRect | null => {
        const up = el.parentElement;
        if (!up || up === document.body) return null;
        if (clipOf.has(up)) return clipOf.get(up) as DOMRect | null;
        const outer = clipFor(up);
        const ucs = getComputedStyle(up);
        let c = outer;
        // `display: contents` has no box, so its overflow hides nothing, and its empty rectangle would hide everything.
        if (ucs.display !== 'contents' && (ucs.overflowX !== 'visible' || ucs.overflowY !== 'visible')) {
          const ur = up.getBoundingClientRect();
          const l = Math.max(ur.left, outer?.left ?? -Infinity);
          const t = Math.max(ur.top, outer?.top ?? -Infinity);
          const rr = Math.min(ur.right, outer?.right ?? Infinity);
          const b = Math.min(ur.bottom, outer?.bottom ?? Infinity);
          c = new DOMRect(l, t, Math.max(0, rr - l), Math.max(0, b - t));
        }
        clipOf.set(up, c);
        return c;
      };
      const rectOf = (el: Element): DOMRect => {
        const r = el.getBoundingClientRect();
        const c = clipFor(el);
        if (!c) return r;
        const l = Math.max(r.left, c.left);
        const t = Math.max(r.top, c.top);
        return new DOMRect(l, t, Math.max(0, Math.min(r.right, c.right) - l), Math.max(0, Math.min(r.bottom, c.bottom) - t));
      };

      const all = [...document.body.querySelectorAll('*')];
      const styles = new Map<Element, CSSStyleDeclaration>();
      for (const el of all) styles.set(el, getComputedStyle(el));

      const isBox = (el: Element, cs: CSSStyleDeclaration) =>
        (visible(cs, 'Top') && visible(cs, 'Bottom')) || filled(cs) || el.matches('button, [role="tab"], input, select, textarea, a[data-slot="button"]');

      for (const el of all) {
        const cs = styles.get(el) as CSSStyleDeclaration;
        if (!seen(cs)) continue;
        const r = rectOf(el);
        if (!inView(r)) continue;

        // Rules, for near misses. Only rules of some length count: a tick is not an edge.
        if (visible(cs, 'Left') && r.height >= 32) vLines.push({ x: r.left, a: r.top, b: r.bottom, el });
        if (visible(cs, 'Right') && r.height >= 32) vLines.push({ x: r.right, a: r.top, b: r.bottom, el });
        if (visible(cs, 'Top') && r.width >= 32) hLines.push({ y: r.top, a: r.left, b: r.right, el });
        if (visible(cs, 'Bottom') && r.width >= 32) hLines.push({ y: r.bottom, a: r.left, b: r.right, el });

        const framed = visible(cs, 'Top') && visible(cs, 'Bottom') && visible(cs, 'Left') && visible(cs, 'Right');
        if (framed) frames.push({ el, r });

        // Text cut off: its box is narrower than the words, and clips or ellipsises them.
        // Screen-reader-only text is clipped to a pixel on purpose; scroll containers hide by design.
        const he = el as HTMLElement;
        const srOnly = r.width <= 2 || r.height <= 2 || cs.clip !== 'auto' || cs.clipPath !== 'none';
        const clips = cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.overflowY === 'hidden' || cs.overflowY === 'clip';
        if (!srOnly && clips && (he.textContent || '').trim()) {
          const lostX = he.scrollWidth - he.clientWidth;
          const lostY = he.scrollHeight - he.clientHeight;
          if (lostX > 1 || lostY > 2)
            cutOff.push([r.left + sx, r.top + sy, r.width, r.height, `${label(el)}: ${lostX > 1 ? `${lostX}px of its text hidden across` : `${lostY}px of its text hidden below`}${cs.textOverflow === 'ellipsis' ? ' (ellipsis)' : ''}`, Math.max(lostX, lostY)]);
        }

        // Text in a box: one line, the box no taller than a control row, and wholly on screen.
        const whole = el.getBoundingClientRect();
        if (Math.abs(whole.height - r.height) > 1 || Math.abs(whole.width - r.width) > 1) continue;
        if (!isBox(el, cs) || r.height > 64 || el.matches('textarea, select')) continue;
        if (he.scrollWidth > he.clientWidth + 1) continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = [...range.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
        if (rects.length === 0) continue;
        const text = (el.textContent || '').trim();
        if (!text) continue;
        const top = Math.min(...rects.map((x) => x.top));
        const bottom = Math.max(...rects.map((x) => x.bottom));
        const left = Math.min(...rects.map((x) => x.left));
        const right = Math.max(...rects.map((x) => x.right));
        // One line only: a wrapped label has no single centre.
        const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        if (bottom - top > lineH * 1.6) continue;
        // The innermost box owns its text: skip a box whose text all sits in a child box.
        // Any descendant box with text of its own owns that text (a tab list holds its tabs' labels).
        const childBox = [...el.querySelectorAll('*')].some((c) => {
          const ccs = styles.get(c);
          return ccs && seen(ccs) && isBox(c, ccs) && (c.textContent || '').trim() !== '';
        });
        if (childBox) continue;

        const bt = parseFloat(cs.borderTopWidth) || 0;
        const bb = parseFloat(cs.borderBottomWidth) || 0;
        const bl = parseFloat(cs.borderLeftWidth) || 0;
        const br = parseFloat(cs.borderRightWidth) || 0;
        const innerTop = r.top + bt;
        const innerBottom = r.bottom - bb;
        // Where the capitals sit: the first line's baseline less half the cap height.
        // Measured on the label, not a leading glyph: an icon font's text node comes first in a
        // button like `[icon] 3 problems`, and its 10px metrics and box are not the label's.
        const label0 = (() => {
          const walk = (skipIcons: boolean) => {
            const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
              acceptNode: (n) =>
                (n.textContent || '').trim() && !(skipIcons && n.parentElement?.closest('[data-slot="nerd-icon"], [aria-hidden="true"]')) ? 1 : 3,
            });
            return w.nextNode();
          };
          return walk(true) ?? walk(false);
        })();
        const tcs = label0?.parentElement ? (styles.get(label0.parentElement) ?? cs) : cs;
        const m = metrics(tcs);
        const lineRect = (() => {
          if (!label0) return rects[0] as DOMRect;
          const range = document.createRange();
          range.selectNodeContents(label0);
          return range.getClientRects()[0] ?? (rects[0] as DOMRect);
        })();
        const half = (lineRect.height - (m.ascent + m.descent)) / 2;
        const baseline = lineRect.top + half + m.ascent;
        const capMid = baseline - m.cap / 2;
        const boxMid = (innerTop + innerBottom) / 2;
        const off = capMid - boxMid;
        checked++;
        offsets.push(r1(off));
        const where = [r.left + sx, r.top + sy, r.width, r.height] as const;
        if (Math.abs(off) > 1.5) offCentre.push([...where, `${label(el)}: caps ${off > 0 ? 'low' : 'high'} by ${r1(Math.abs(off))}px`, Math.abs(off)]);

        // Bunched: text against the inside edge. Only where there is an edge or fill to bunch against.
        if ((visible(cs, 'Left') || filled(cs)) && cs.display !== 'inline' && el.matches(':not(input)')) {
          const gapL = left - (r.left + bl);
          const gapR = r.right - br - right;
          const gap = Math.min(gapL, gapR);
          if (gap < 3 && r.width < 400) crowded.push([...where, `${label(el)}: text ${r1(Math.max(0, gap))}px from the ${gapL < gapR ? 'left' : 'right'} edge`, 3 - gap]);
        }
      }

      // A frame close inside another frame: a box in a box.
      for (const { el, r } of frames) {
        let up = el.parentElement;
        while (up && !frames.some((f) => f.el === up)) up = up.parentElement;
        if (!up) continue;
        const o = rectOf(up);
        const gaps = [r.top - o.top, o.bottom - r.bottom, r.left - o.left, o.right - r.right];
        const near = (g: number) => g >= -0.5 && g <= 16;
        // Inset on both sides of one axis is a box in a box (a card in a column); one side alone is layout.
        const nestedIn = (near(gaps[0] as number) && near(gaps[1] as number)) || (near(gaps[2] as number) && near(gaps[3] as number));
        if (nestedIn && r.width > 40 && r.height > 20)
          nested.push([o.left + sx, o.top + sy, o.width, o.height, `${label(el)} framed inside ${label(up)}, ${gaps.map((g) => r1(g)).join('/')}px apart`, 13 - Math.min(...gaps.filter(near))]);
      }

      // Rules 1–4px apart that run alongside each other.
      const nearMiss: [number, number, number, number, string, number][] = [];
      const pairs = <T extends { a: number; b: number; el: Element }>(lines: T[], at: (l: T) => number, vertical: boolean) => {
        const sorted = [...lines].sort((p, q) => at(p) - at(q));
        for (let i = 0; i < sorted.length; i++) {
          for (let j = i + 1; j < sorted.length; j++) {
            const p = sorted[i] as T;
            const q = sorted[j] as T;
            const d = at(q) - at(p);
            if (d > 4) break;
            if (d < 1 || p.el.contains(q.el) || q.el.contains(p.el)) continue;
            const overlap = Math.min(p.b, q.b) - Math.max(p.a, q.a);
            if (overlap < -8) continue;
            const a = Math.min(p.a, q.a);
            const b = Math.max(p.b, q.b);
            const box = vertical ? [at(p) - 3 + sx, a + sy, d + 6, b - a] : [a + sx, at(p) - 3 + sy, b - a, d + 6];
            nearMiss.push([box[0] as number, box[1] as number, box[2] as number, box[3] as number, `${d <= 1.5 ? 'double rule' : `${vertical ? 'edges' : 'rules'} ${r1(d)}px apart`}: ${label(p.el)} / ${label(q.el)}`, 5 - d]);
          }
        }
      };
      pairs(vLines, (l) => l.x, true);
      pairs(hLines, (l) => l.y, false);

      // Rules that continue one another across a column boundary but step up or down.
      const steps: [number, number, number, number, string, number][] = [];
      for (const p of hLines) {
        for (const q of hLines) {
          if (p === q || p.el.contains(q.el) || q.el.contains(p.el)) continue;
          const meet = Math.abs(q.a - p.b) <= 2;
          const d = Math.abs(q.y - p.y);
          // Header rules: both wide, not the edges of two small boxes that happen to touch.
          if (!meet || d < 2 || d > 32 || p.b - p.a < 160 || q.b - q.a < 160) continue;
          const y = Math.min(p.y, q.y);
          steps.push([p.b - 24 + sx, y - 3 + sy, 48, d + 6, `rules step ${r1(d)}px where they meet: ${label(p.el)} / ${label(q.el)}`, 33 - d]);
        }
      }

      // Rows drawn as boxes: framed siblings of one width, close together.
      const stacked: [number, number, number, number, string, number][] = [];
      const byParent = new Map<Element, DOMRect[]>();
      for (const { el, r } of frames) {
        if (r.height > 48 || !el.parentElement) continue;
        // Siblings, or siblings' only children (an li holding a link).
        const key = el.parentElement.children.length === 1 && el.parentElement.parentElement ? el.parentElement.parentElement : el.parentElement;
        byParent.set(key, [...(byParent.get(key) ?? []), r]);
      }
      for (const [parent, rs] of byParent) {
        const col = rs.filter((x) => Math.abs(x.width - (rs[0] as DOMRect).width) < 2).sort((a, b) => a.top - b.top);
        const close = col.every((x, i) => i === 0 || (x.top - (col[i - 1] as DOMRect).bottom >= -0.5 && x.top - (col[i - 1] as DOMRect).bottom <= 12));
        if (col.length >= 3 && close) {
          const a = col[0] as DOMRect;
          const z = col[col.length - 1] as DOMRect;
          stacked.push([a.left + sx, a.top + sy, a.width, z.bottom - a.top, `${col.length} framed rows stacked in ${label(parent)}`, col.length]);
        }
      }

      const top = (xs: [number, number, number, number, string, number][]) =>
        xs.sort((p, q) => q[5] - p[5]).slice(0, max).map(([x, y, w, h, why]) => [r1(x), r1(y), r1(w), r1(h), why] as const);
      return { offCentre: top(offCentre), crowded: top(crowded), cutOff: top(cutOff), nested: top(nested), nearMiss: top(nearMiss), stacked: top(stacked), steps: top(steps), checked, offsets };
    },
    { fullPage, max: MAX_FINDINGS },
  );
}
