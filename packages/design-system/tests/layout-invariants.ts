/**
 * The page-side layout detector: escape, spill, truncation and overlap, found as geometry.
 *
 * It is here because two things read it and only one direction is allowed between them: the composition
 * walk (`composition/detect.ts`), and the report package's plates
 * (`design-system-report/reports/layout-invariants.ts`), which also says what each check means and
 * adds the font check, the allowlist and the mutants.
 */

export type Invariant = 'escape' | 'spill' | 'truncation' | 'overlap' | 'font';

export interface Violation {
  inv: Invariant;
  component: string;
  state: string;
  rung: string;
  page: number;
  /** data-slot of the offending element, else a short selector path. */
  where: string;
  /** The value of `InspectOptions.nodeAttribute` on the nearest element that has it. */
  node?: string;
  detail: string;
  /** Stable across runs: invariant | component | where. Rung and state are deliberately left out. */
  ratchetKey: string;
}

export interface InspectOptions {
  /** Limit to one cell, `component/state/rung`. */
  only?: string;
  /** px. Boxes and text may exceed their container by this much (sub-pixel layout, rounding). */
  tolerance?: number;
  /** px of overlap on both axes before two boxes count as overlapping. */
  overlapTolerance?: number;
  /** Also name the nearest element at or above the offender that carries this attribute. */
  nodeAttribute?: string;
}

export interface RawViolation extends Omit<Violation, 'ratchetKey'> {
  /** The offending element, for the mutation harness only (never serialised across). */
}

/**
 * Page side. Self-contained: it is serialised with Function.prototype.toString, so it may not
 * reference anything outside its own body.
 */
export function inspectLayout(opts: InspectOptions = {}): RawViolation[] {
  const tol = opts.tolerance ?? 1;
  const otol = opts.overlapTolerance ?? 1.5;
  const out: RawViolation[] = [];
  const f = (n: number) => Math.round(n * 10) / 10;

  const cells = [...document.querySelectorAll<HTMLElement>('[data-component][data-state][data-rung]')].filter(
    (c) => !opts.only || `${c.dataset.component}/${c.dataset.state}/${c.dataset.rung}` === opts.only,
  );

  const path = (el: Element, root: Element) => {
    const slot = el.closest('[data-slot]');
    if (slot && root.contains(slot)) {
      const own = el === slot ? '' : ` > ${el.tagName.toLowerCase()}`;
      return `${slot.getAttribute('data-slot')}${own}`;
    }
    const parts: string[] = [];
    for (let a: Element | null = el; a && a !== root && parts.length < 3; a = a.parentElement) {
      const sibs = a.parentElement ? [...a.parentElement.children].filter((c) => c.tagName === a!.tagName) : [];
      parts.unshift(a.tagName.toLowerCase() + (sibs.length > 1 ? `:nth-of-type(${sibs.indexOf(a) + 1})` : ''));
    }
    return parts.join(' > ');
  };

  const isSrOnly = (el: Element, cs: CSSStyleDeclaration) => {
    const r = el.getBoundingClientRect();
    return /absolute|fixed/.test(cs.position) && r.width <= 1 && r.height <= 1 && (cs.overflowX !== 'visible' || cs.clip !== 'auto' || /inset|rect/.test(cs.clipPath));
  };
  const outOfFlow = (cs: CSSStyleDeclaration) => /absolute|fixed|sticky/.test(cs.position);
  // A closed <details> paints only its summary, but Chromium still lays the rest out and reports
  // their rects, which would read as an overlap with whatever follows the fold.
  const folded = (el: Element) => el.parentElement instanceof HTMLDetailsElement && !el.parentElement.open && el.tagName !== 'SUMMARY';
  const hiddenish = (el: Element, cs: CSSStyleDeclaration) => cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || folded(el) || isSrOnly(el, cs);

  /** True when the element or any ancestor up to `root` is not rendered for a sighted reader, or is out of flow. */
  const skipTree = (el: Element, root: Element, outOfFlowToo: boolean) => {
    for (let a: Element | null = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (hiddenish(a, cs)) return true;
      if (outOfFlowToo && outOfFlow(cs)) return true;
      if (a === root) break;
    }
    return false;
  };
  /**
   * scrollWidth also counts absolutely positioned decoration (registration marks hung off a corner).
   * Re-measure from in-flow descendants only: do their rects, and the element's own text, stay inside the
   * client box? Screen px, so a scaled plate measures the same as an unscaled one.
   */
  const inFlowExtentExceeds = (el: HTMLElement, cs: CSSStyleDeclaration, t: number, fs: number) => {
    const r = el.getBoundingClientRect();
    const sx = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;
    const sy = el.offsetHeight > 0 ? r.height / el.offsetHeight : 1;
    const right = r.left + (parseFloat(cs.borderLeftWidth) + el.clientWidth) * sx;
    const bottom = r.top + (parseFloat(cs.borderTopWidth) + el.clientHeight) * sy;
    let maxR = -Infinity;
    // How far the lowest in-flow item reaches past the bottom, less the leading it is allowed.
    let overB = -Infinity;
    const take = (rr: number, b: number, allowed: number) => { if (rr > maxR) maxR = rr; if (b - allowed > overB) overB = b - allowed; };
    const allowance = (size: number) => Math.max(t, 0.25 * size) * sy;
    const rg = document.createRange();
    const walk = (node: Element) => {
      for (const c of node.childNodes) {
        if (c.nodeType === 3 && (c.nodeValue ?? '').trim()) {
          // A text line pokes out by a fraction of its own font size, however deep it sits: a
          // leading-none heading wrapped in a layout box is the same non-defect as one that is not.
          const own = parseFloat(getComputedStyle(node).fontSize) || 0;
          rg.selectNodeContents(c);
          for (const q of rg.getClientRects()) if (q.width > 0.5) take(q.right, q.bottom, allowance(Math.max(fs, own)));
        } else if (c.nodeType === 1) {
          const k = c as HTMLElement;
          const ks = getComputedStyle(k);
          if (outOfFlow(ks) || ks.display === 'none') continue;
          const kr = k.getBoundingClientRect();
          if (kr.width > 0 && kr.height > 0) take(kr.right, kr.bottom, allowance(fs));
          walk(k);
        }
      }
    };
    walk(el);
    return maxR > right + t * sx || overB > bottom;
  };
  const hasText = (el: Element) => (el.textContent ?? '').trim().length > 0;

  const push = (cell: HTMLElement, inv: Invariant, el: Element, detail: string) => {
    const sheet = cell.closest<HTMLElement>('[data-page]');
    out.push({
      inv,
      component: cell.dataset.component ?? '',
      state: cell.dataset.state ?? '',
      rung: cell.dataset.rung ?? '',
      page: Number(sheet?.dataset.page ?? 0),
      where: path(el, cell),
      ...(opts.nodeAttribute ? { node: el.closest(`[${opts.nodeAttribute}]`)?.getAttribute(opts.nodeAttribute) ?? undefined } : {}),
      detail,
    });
  };

  for (const cell of cells) {
    const body = (cell.lastElementChild as HTMLElement | null) ?? cell;
    const br = body.getBoundingClientRect();
    const els = [body, ...body.querySelectorAll<HTMLElement>('*')].filter((e) => !(e instanceof SVGElement) && !skipTree(e, body, false));

    // 1 + 3: escape and truncation
    for (const el of els) {
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' || cs.display === 'contents') continue;
      if (/^(auto|scroll)$/.test(cs.overflowX) || /^(auto|scroll)$/.test(cs.overflowY)) {
        // A scroll container's overflow is its purpose. (It never prints.)
        if (!/ellipsis/.test(cs.textOverflow)) continue;
      }
      if (el.clientWidth === 0 && el.clientHeight === 0) continue;
      const dw = el.scrollWidth - el.clientWidth;
      // Vertical: a line box taller than its leading (leading-none headings, descenders) pokes out by a fraction of the font size without being a defect.
      const fs = Math.max(parseFloat(cs.fontSize), ...[...el.children].map((k) => parseFloat(getComputedStyle(k).fontSize) || 0));
      const dh = el.scrollHeight - el.clientHeight - Math.max(0, 0.25 * fs - tol);
      const clamped = (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || /ellipsis/.test(cs.textOverflow);
      const cutting = /hidden|clip/.test(cs.overflowX + cs.overflowY);
      if (clamped && cutting && (dw > tol || dh > tol)) {
        push(cell, 'truncation', el, `${cs.webkitLineClamp !== 'none' ? 'line-clamp ' + cs.webkitLineClamp : 'ellipsis'}: content ${el.scrollWidth}x${el.scrollHeight} in box ${el.clientWidth}x${el.clientHeight}`);
        continue;
      }
      // A clipped box with nothing to read in it is decoration (a bar, a skeleton shimmer, a rail).
      if (cutting && !hasText(el)) continue;
      if ((dw > tol || dh > tol) && inFlowExtentExceeds(el, cs, tol, fs)) {
        push(cell, 'escape', el, `content ${el.scrollWidth}x${el.scrollHeight} outgrew box ${el.clientWidth}x${el.clientHeight} (overflow ${cs.overflowX}/${cs.overflowY})`);
      }
    }

    // 2: text spill, per text node line rect
    interface TextRect { owner: HTMLElement; l: number; t: number; r: number; b: number; s: string }
    const trs: TextRect[] = [];
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const owner = n.parentElement;
      if (!owner || !(n.nodeValue ?? '').trim() || owner instanceof SVGElement || owner.closest('svg')) continue;
      if (skipTree(owner, body, false)) continue;
      if (/^(SELECT|OPTION|SCRIPT|STYLE|TITLE|DESC)$/.test(owner.tagName)) continue;
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
      // Containing block: nearest ancestor that is not inline.
      let box: HTMLElement | null = owner;
      while (box && box !== body.parentElement && /^(inline|contents)$/.test(getComputedStyle(box).display)) box = box.parentElement;
      box = box ?? body;
      const bcs = getComputedStyle(box);
      const bb = box.getBoundingClientRect();
      // The plates are printed scaled (a transform on an ancestor): computed lengths are layout px, rects are screen px.
      const sx = box.offsetWidth > 0 ? bb.width / box.offsetWidth : 1;
      const sy = box.offsetHeight > 0 ? bb.height / box.offsetHeight : 1;
      const cl = bb.left + (parseFloat(bcs.borderLeftWidth) + parseFloat(bcs.paddingLeft)) * sx;
      const cr = bb.right - (parseFloat(bcs.borderRightWidth) + parseFloat(bcs.paddingRight)) * sx;
      const ct = bb.top + (parseFloat(bcs.borderTopWidth) + parseFloat(bcs.paddingTop)) * sy;
      const cb = bb.bottom - (parseFloat(bcs.borderBottomWidth) + parseFloat(bcs.paddingBottom)) * sy;
      const text = (n.nodeValue ?? '').trim().slice(0, 24);
      const oop = skipTree(owner, body, true);
      let worst = 0;
      let what = '';
      // What a reader can see of this text: narrowed by every clipping ancestor (an ellipsised line's
      // untruncated tail lies under its neighbour but is not painted).
      const vis = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
      for (let a: HTMLElement | null = owner; a && a !== body.parentElement; a = a.parentElement) {
        const o = getComputedStyle(a);
        if (o.overflowX !== 'visible') { const q = a.getBoundingClientRect(); vis.l = Math.max(vis.l, q.left); vis.r = Math.min(vis.r, q.right); }
        if (o.overflowY !== 'visible') { const q = a.getBoundingClientRect(); vis.t = Math.max(vis.t, q.top); vis.b = Math.min(vis.b, q.bottom); }
      }
      for (const r of rects) {
        if (!oop) {
          const l = Math.max(r.left, vis.l);
          const rr = Math.min(r.right, vis.r);
          const t = Math.max(r.top, vis.t);
          const b = Math.min(r.bottom, vis.b);
          if (rr - l > 0.5 && b - t > 0.5) trs.push({ owner, l, t, r: rr, b, s: text });
        }
        // Text centred in a narrower flex/grid track legitimately straddles nothing; only flag
        // the sides the box can actually push on. Vertical: a line box may exceed a fixed height.
        const right = r.right - cr;
        const left = cl - r.left;
        const bottom = r.bottom - cb;
        const top = ct - r.top;
        const m = Math.max(right, left);
        if (m > tol && m > worst && !/ellipsis/.test(bcs.textOverflow)) { worst = m; what = right >= left ? `right +${f(right)}px` : `left +${f(left)}px`; }
        const mv = Math.max(bottom, top);
        // Vertical spill only counts when the box has a fixed height (content-sized boxes grow).
        if (mv > tol + 1 && bcs.height !== 'auto' && /px$/.test(bcs.height) && box.scrollHeight <= box.clientHeight + tol && mv > worst) { worst = mv; what = bottom >= top ? `bottom +${f(bottom)}px` : `top +${f(top)}px`; }
      }
      if (worst > 0 && !oop) {
        const clipping = /hidden|clip/.test(bcs.overflowX + bcs.overflowY);
        push(cell, 'spill', owner, `"${text}" ${clipping ? 'cut off by' : 'spills past'} ${box.getAttribute('data-slot') ?? box.tagName.toLowerCase()} content box (${what}); box ${f(cr - cl)}x${f(cb - ct)}`);
      }
    }
    // Anything painted past the cell body's right edge with nothing clipping it prints over the neighbour.
    for (const el of els) {
      if (el === body) continue;
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || outOfFlow(cs)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.right <= br.right + tol) continue;
      let clipped = false;
      for (let a: HTMLElement | null = el.parentElement; a && a !== body.parentElement; a = a.parentElement) {
        const o = getComputedStyle(a);
        if (o.overflowX !== 'visible') { clipped = true; break; }
      }
      if (!clipped && (hasText(el) || el.children.length === 0)) push(cell, 'spill', el, `box runs ${f(r.right - br.right)}px past the cell's right edge (cell ${f(br.width)}px)`);
    }

    // 4a: sibling boxes
    for (const parent of [body, ...body.querySelectorAll<HTMLElement>('*')]) {
      if (parent instanceof SVGElement || skipTree(parent, body, false)) continue;
      const kids = [...parent.children].filter((k): k is HTMLElement => {
        if (k instanceof SVGElement) return false;
        const cs = getComputedStyle(k);
        if (hiddenish(k, cs) || outOfFlow(cs) || cs.display === 'contents' || cs.display === 'none') return false;
        const r = k.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && cs.display !== 'inline';
      });
      for (let i = 0; i < kids.length; i++) {
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i]!.getBoundingClientRect();
          const b = kids[j]!.getBoundingClientRect();
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > otol && oy > otol) {
            push(cell, 'overlap', kids[i]!, `sibling boxes intersect by ${f(ox)}x${f(oy)}px with ${path(kids[j]!, body)}`);
          }
        }
      }
    }
    // 4b: text rects of unrelated elements
    for (let i = 0; i < trs.length; i++) {
      for (let j = i + 1; j < trs.length; j++) {
        const a = trs[i]!;
        const b = trs[j]!;
        if (a.owner === b.owner || a.owner.contains(b.owner) || b.owner.contains(a.owner)) continue;
        const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        // Line boxes of tight leading overlap vertically by a few px; demand a real share of the shorter rect.
        if (ox > otol && oy > Math.max(otol, 0.35 * Math.min(a.b - a.t, b.b - b.t))) {
          push(cell, 'overlap', a.owner, `text "${a.s}" overlaps "${b.s}" (${path(b.owner, body)}) by ${f(ox)}x${f(oy)}px`);
        }
      }
    }
  }
  return out;
}
