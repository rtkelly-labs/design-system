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

/** Bit flags for the analysis layers; the same rules `measureDomFacts` counts by, plus off-token colour. */
export const FLAG = { strong: 1, framed: 2, shadow: 4, upper: 8, offToken: 16 } as const;

/** The style keys that carry a colour, and so have token roles. */
export const COLOUR_KEYS = ['bc', 'bg', 'fg', 'sh'] as const;
export type ColourKey = (typeof COLOUR_KEYS)[number];

/**
 * Which design-system tokens produce a drawn colour, resolved in the element's own
 * Level scope. Names are `--ds-` tokens without the prefix (`accent-primary`), roles
 * before palette entries. Several tokens can share one value, so this is a set.
 * A colour built from tokens is decomposed: `accent-primary/25` is a token at an
 * alpha (Tailwind's `/25`), `accent-primary 16% surface-raised` an oklab mix of two.
 * `[]` means off-token: a solid colour no token or mix of two produces.
 * `['~derived']` is a translucent colour that matches no token.
 */
export type TokenRoles = Partial<Record<ColourKey, string[]>>;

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
  /** The nearest `data-slot`, self or ancestor: the design-system part that drew it. Empty outside any. */
  c?: string;
  /** Token roles for each drawn colour. Absent in captures from before attribution. */
  t?: TokenRoles;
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

    // Every --ds- custom property the page's stylesheets declare.
    const tokenNames = new Set<string>();
    const walk = (rules: CSSRuleList) => {
      for (const r of Array.from(rules)) {
        const style = (r as CSSStyleRule).style;
        if (style) for (let i = 0; i < style.length; i += 1) if (style[i]!.startsWith('--ds-')) tokenNames.add(style[i]!);
        const inner = (r as CSSGroupingRule).cssRules;
        if (inner) walk(inner);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try { walk(sheet.cssRules); } catch { /* a cross-origin sheet holds no tokens */ }
    }
    const sortedTokens = [...tokenNames].sort((a, b) => Number(a.startsWith('--ds-palette-')) - Number(b.startsWith('--ds-palette-')) || (a < b ? -1 : 1));

    // Per Level scope (the nearest [data-theme]), each colour token as the browser computes it,
    // so it matches an element's computed colours string for string.
    const scopes = new Map<Element, Map<string, string[]>>();
    type Lab = [number, number, number];
    const labs = new Map<Element, Array<{ lab: Lab; names: string[] }>>();
    const OKLAB_RE = /^oklab\(\s*([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)\s*(?:\/\s*([\d.e]+))?\s*\)$/;
    const parseOklab = (c: string): { lab: Lab; alpha: number } | null => {
      const m = c.match(OKLAB_RE);
      return m ? { lab: [Number(m[1]), Number(m[2]), Number(m[3])], alpha: m[4] === undefined ? 1 : Number(m[4]) } : null;
    };
    const tokensIn = (scope: Element): Map<string, string[]> => {
      let map = scopes.get(scope);
      if (map) return map;
      map = new Map();
      const values: Array<{ lab: Lab; names: string[] }> = [];
      const host = scope === document.documentElement ? document.body : scope;
      const probe = document.createElement('span');
      probe.style.display = 'none';
      host.appendChild(probe);
      const declared = getComputedStyle(scope);
      for (const name of sortedTokens) {
        const raw = declared.getPropertyValue(name).trim();
        if (!raw || !CSS.supports('color', raw)) continue;
        probe.style.color = `var(${name})`;
        const computed = getComputedStyle(probe).color;
        const list = map.get(computed) ?? [];
        list.push(name.slice(5));
        map.set(computed, list);
        // The same token in oklab, for decomposing mixes; translucent tokens are not mixed from.
        probe.style.color = `color-mix(in oklab, var(${name}) 100%, black)`;
        const ok = parseOklab(getComputedStyle(probe).color);
        if (ok && ok.alpha === 1) {
          const same = values.find((v) => v.lab.every((x, i) => Math.abs(x - ok.lab[i]!) < 1e-4));
          if (same) same.names.push(name.slice(5));
          else values.push({ lab: ok.lab, names: [name.slice(5)] });
        }
      }
      probe.remove();
      scopes.set(scope, map);
      labs.set(scope, values);
      return map;
    };
    const near = (a: Lab, b: Lab, tol: number) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < tol;
    // A token at an alpha, or an opaque oklab mix of two tokens at a whole percentage.
    const decompose = (colour: string, scope: Element): string[] => {
      const ok = parseOklab(colour);
      const values = labs.get(scope);
      if (!ok || !values) return [];
      if (ok.alpha < 1) {
        const pct = Math.round(ok.alpha * 100);
        return values.filter((v) => near(v.lab, ok.lab, 0.002)).flatMap((v) => v.names.map((n) => `${n}/${pct}`));
      }
      const out: string[] = [];
      for (let i = 0; i < values.length; i += 1) {
        for (let j = 0; j < values.length; j += 1) {
          if (i === j) continue;
          const A = values[i]!.lab;
          const B = values[j]!.lab;
          const d: Lab = [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
          const len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
          if (len < 1e-6) continue;
          const p = ((ok.lab[0] - B[0]) * d[0] + (ok.lab[1] - B[1]) * d[1] + (ok.lab[2] - B[2]) * d[2]) / len;
          // Each mix is found from both ends; keep the smaller share first, as authored.
          if (p <= 0 || p > 0.5) continue;
          const pct = Math.round(p * 100);
          if (Math.abs(p * 100 - pct) > 0.6) continue;
          const mixed: Lab = [B[0] + p * d[0], B[1] + p * d[1], B[2] + p * d[2]];
          if (!near(mixed, ok.lab, 0.002)) continue;
          for (const a of values[i]!.names) for (const b of values[j]!.names) out.push(`${a} ${pct}% ${b}`);
        }
      }
      return out.slice(0, 48);
    };
    const COLOUR_RE = /(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}\b/i;
    const alphaOf = (c: string): number => {
      const rgba = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/);
      if (rgba) return Number(rgba[1]);
      const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
      return slash ? Number(slash[1]) / (slash[2] ? 100 : 1) : 1;
    };
    const rolesOf = (colour: string, el: Element): string[] => {
      const scope = el.closest('[data-theme]') ?? document.documentElement;
      const map = tokensIn(scope);
      const hit = map.get(colour);
      if (hit) return hit;
      const parts = decompose(colour, scope);
      if (parts.length) return parts;
      return alphaOf(colour) < 1 ? ['~derived'] : [];
    };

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

    const out: Array<{ p: string; l: string; r: [number, number, number, number]; s: Record<string, string>; f: number; c: string; t: Record<string, string[]> }> = [];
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
      const style: Record<string, string> = {
        bw: anyBorder ? widths.join(' ') : '',
        bc: anyBorder ? cs.borderTopColor : '',
        sh: cs.boxShadow === 'none' ? '' : cs.boxShadow,
        bg: ground ? cs.backgroundColor : '',
        fg: text ? cs.color : '',
        fw: text ? cs.fontWeight : '',
        tt: text ? cs.textTransform : '',
        fs: text ? cs.fontSize : '',
      };
      const t: Record<string, string[]> = {};
      for (const k of ['bc', 'bg', 'fg', 'sh']) {
        const v = k === 'sh' ? (style.sh.match(COLOUR_RE)?.[0] ?? '') : style[k]!;
        if (!v) continue;
        t[k] = rolesOf(v, node);
        if (t[k]!.length === 0) f |= 16;
      }
      out.push({
        p: pathOf(node),
        l: `${node.tagName.toLowerCase()}${slot ? `[${slot}]` : ''}${own ? ` "${own.slice(0, 40)}"` : ''}`,
        r: [Math.round(seen[0]), Math.round(seen[1]), Math.round(seen[2]), Math.round(seen[3])],
        s: style,
        f,
        c: node.closest('[data-slot]')?.getAttribute('data-slot') ?? '',
        t,
      });
    }
    return out;
  }, !fullPage) as unknown as Promise<ElementRecord[]>;
}
