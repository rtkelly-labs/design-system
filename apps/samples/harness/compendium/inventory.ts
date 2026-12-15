import type { Page } from 'playwright';

/**
 * The element inventory: every visible element on a plate that draws something
 * (a frame, a shadow, a ground, text or a control), with its box and the
 * computed styles that carry visual weight. It is the data the review edition
 * compares, so a change is found in the DOM, not guessed from pixels: a 16px
 * reflow moves pixels everywhere but changes one element's height.
 *
 * Elements are keyed by their path from <body>, built from tag, `data-slot` and
 * position among same-tag siblings. Two variants render the same samples
 * source, so the same element has the same path in both.
 */

/** Computed style signature. Empty string means "not drawn" (no border, no ground, no text). */
export interface ElementStyle {
  /** Border widths, top right bottom left, in px. */
  bw: string;
  /** Border colour (top), when a border is drawn. */
  bc: string;
  /** Box shadow, `none` when absent. */
  sh: string;
  /** Background colour, when not transparent. */
  bg: string;
  /** Text colour, when the element owns text. */
  fg: string;
  /** Font weight, when the element owns text. */
  fw: string;
  /** Text transform, when the element owns text. */
  tt: string;
  /** Font size, when the element owns text. */
  fs: string;
}

/** Bit flags for the analysis layers; the same rules `measureDomFacts` counts by. */
export const FLAG = { strong: 1, framed: 2, shadow: 4, upper: 8 } as const;

export interface ElementRecord {
  /** Stable path from <body>, e.g. `main:1>header:1>button[button]:2`. */
  p: string;
  /** Short human label: tag, slot and the first of its own text. */
  l: string;
  /** Visible part of the border box in CSS px (clipped by scrolling ancestors and, on a viewport plate, the viewport): x, y, width, height. */
  r: [number, number, number, number];
  s: ElementStyle;
  /** FLAG bits. */
  f: number;
}

/** Inventory every drawing element; a viewport plate records only what intersects the viewport. */
export async function measureDomInventory(page: Page, fullPage = true): Promise<ElementRecord[]> {
  return page.evaluate((viewportOnly: boolean) => {
    const transparent = (c: string) =>
      !c || c === 'transparent' || /rgba?\([^)]*,\s*0\s*\)$/.test(c) || /\/\s*0%?\s*\)$/.test(c);
    const offsetShadow = (sh: string): boolean => {
      if (!sh || sh === 'none') return false;
      return sh.split(/,(?![^(]*\))/).some((part) => {
        if (part.includes('inset')) return false;
        const lengths = part
          .replace(/[a-z-]+\([^)]*\)/gi, ' ')
          .replace(/#[0-9a-f]{3,8}/gi, ' ')
          .match(/-?\d*\.?\d+(?=px|\b)/g);
        return Boolean(lengths && lengths.length >= 2 && (Math.abs(+lengths[0]!) >= 0.5 || Math.abs(+lengths[1]!) >= 0.5));
      });
    };
    let strongBorder = '';
    const probe = document.createElement('div');
    probe.style.display = 'none';
    probe.style.borderColor = 'var(--ds-border-strong)';
    document.body.appendChild(probe);
    strongBorder = getComputedStyle(probe).borderTopColor;
    probe.remove();

    const CONTROL = 'button, input, select, textarea, a, [role="button"], [role="tab"], [role="combobox"], [data-slot]';
    const pathOf = (el: Element): string => {
      const segs: string[] = [];
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
        let i = 1;
        for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i += 1;
        const slot = n.getAttribute('data-slot');
        segs.push(`${n.tagName.toLowerCase()}${slot ? `[${slot}]` : ''}:${i}`);
      }
      return segs.reverse().join('>');
    };

    // What a scrolling or clipping ancestor hides is not on the plate: clip every box to them.
    const clips = new Map<Element, DOMRect | null>();
    const clipOf = (a: Element): DOMRect | null => {
      if (!clips.has(a)) {
        const cs = getComputedStyle(a);
        clips.set(a, cs.overflowX !== 'visible' || cs.overflowY !== 'visible' ? a.getBoundingClientRect() : null);
      }
      return clips.get(a)!;
    };
    const visibleBox = (el: Element, r: DOMRect): [number, number, number, number] | null => {
      let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
      for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        const c = clipOf(a);
        if (!c) continue;
        x0 = Math.max(x0, c.left); y0 = Math.max(y0, c.top); x1 = Math.min(x1, c.right); y1 = Math.min(y1, c.bottom);
      }
      if (viewportOnly) { x0 = Math.max(x0, 0); y0 = Math.max(y0, 0); x1 = Math.min(x1, innerWidth); y1 = Math.min(y1, innerHeight); }
      return x1 - x0 >= 1 && y1 - y0 >= 1 ? [x0, y0, x1 - x0, y1 - y0] : null;
    };

    const out: Array<{ p: string; l: string; r: [number, number, number, number]; s: Record<string, string>; f: number }> = [];
    for (const node of document.body.querySelectorAll('*')) {
      if (!(node instanceof HTMLElement || node instanceof SVGSVGElement)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const seen = visibleBox(node, rect);
      if (!seen) continue;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;

      const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map((w) => Math.round(parseFloat(w) || 0));
      const styles = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
      const drawn = widths.map((w, i) => w > 0 && styles[i] !== 'none' && styles[i] !== 'hidden');
      const anyBorder = drawn.some(Boolean) && !transparent(cs.borderTopColor);
      const framed = drawn.every(Boolean) && Math.min(...widths) >= 1 && !transparent(cs.borderTopColor);
      const shadow = offsetShadow(cs.boxShadow);
      const ground = !transparent(cs.backgroundColor);

      let own = '';
      for (const c of node.childNodes) if (c.nodeType === Node.TEXT_NODE) own += c.textContent ?? '';
      own = own.replace(/\s+/g, ' ').trim();
      const text = /[A-Za-z0-9]/.test(own);
      const control = node.matches(CONTROL);
      if (!anyBorder && !shadow && !ground && !text && !control) continue;

      let f = 0;
      if (framed) f |= 1 << 1;
      if (shadow) f |= 1 << 2;
      if (text && (cs.textTransform === 'uppercase' || (own.length <= 48 && /[A-Z].*[A-Z]/.test(own) && own === own.toUpperCase()))) f |= 1 << 3;
      const nearest = node.closest('[data-weight]')?.getAttribute('data-weight');
      if (node.getAttribute('data-weight') === 'strong') f |= 1;
      else if (framed || shadow) {
        if (nearest === 'strong') f |= 1;
        else if (nearest !== 'quiet' && (shadow || (framed && (Math.min(...widths) >= 2 || cs.borderTopColor === strongBorder)))) f |= 1;
      }

      const slot = node.getAttribute('data-slot');
      out.push({
        p: pathOf(node),
        l: `${node.tagName.toLowerCase()}${slot ? `[${slot}]` : ''}${own ? ` "${own.slice(0, 40)}"` : ''}`,
        r: [Math.round(seen[0]), Math.round(seen[1]), Math.round(seen[2]), Math.round(seen[3])],
        s: {
          bw: anyBorder ? widths.join(' ') : '',
          bc: anyBorder ? cs.borderTopColor : '',
          sh: cs.boxShadow === 'none' ? '' : cs.boxShadow,
          bg: ground ? cs.backgroundColor : '',
          fg: text ? cs.color : '',
          fw: text ? cs.fontWeight : '',
          tt: text ? cs.textTransform : '',
          fs: text ? cs.fontSize : '',
        },
        f,
      });
    }
    return out;
  }, !fullPage) as unknown as Promise<ElementRecord[]>;
}
