/**
 * Layout invariants: rendering defects found as geometry, not by eye.
 *
 * `inspectLayout` (`packages/design-system/tests/layout-invariants.ts`) runs inside Chromium (print media, paper width) over every plate cell
 * ([data-component][data-state][data-rung]) and reports:
 *
 *   escape      an element's content outgrew its own box: scrollWidth > clientWidth or scrollHeight >
 *               clientHeight, whatever `overflow` says (hidden hides the defect, it does not fix it)
 *   spill       a text rect reaches past the content box of its nearest block ancestor (visible
 *               overflow: it prints over the border or the neighbour; hidden/clip: it is cut off), or
 *               any painted element runs past the cell's right edge
 *   truncation  text-overflow: ellipsis or a line-clamp that is actually cutting (scroll > client)
 *   overlap     sibling boxes, and text rects of unrelated elements, that intersect
 *
 * `inspectFonts` is the fifth, read from the PDF with pdfjs-dist: which font each printed glyph run used,
 * and which characters were drawn in a face outside the design system's set (tofu / fallback).
 *
 * Every violation carries the plate cell, the offending element's data-slot (else a short selector
 * path) and the measured numbers. `ratchetKey` is stable across runs so a baseline can be recorded and
 * only new violations fail.
 */

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { inspectLayout, type InspectOptions, type Invariant, type RawViolation, type Violation } from '../../design-system/tests/layout-invariants';

export type { Violation };

/** Why a finding is not a defect. Matched on invariant, component and slot/selector substring. */
export interface Allow {
  inv?: Invariant;
  component?: string;
  /** Substring of `where`. */
  where?: string;
  reason: string;
}

// ---------------------------------------------------------------------------------------------
// Fonts, from the PDF.

export const ALLOWED_FONTS = ['JetBrains Mono', 'Barlow', 'DS Symbols', 'Symbols Nerd Font Mono'] as const;
const squash = (s: string) => s.replace(/^[A-Z]{6}\+/, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
// pdf.js reports the Nerd Font under its PostScript name, not its family name. DS Symbols is cut from
// JetBrains Mono and carries its PostScript name, so it reads as the mono face.
const allowedSquashed = [...ALLOWED_FONTS.map(squash), 'symbolsnfm'];
export const fontAllowed = (name: string) => allowedSquashed.some((a) => squash(name).includes(a));

export interface FontFinding {
  page: number;
  font: string;
  chars: string;
  /** Cell the run sits in, when it can be placed. */
  cell?: string;
}

interface PdfTextItem { str: string; fontName: string; transform: number[] }
interface PdfPageLike {
  view: number[];
  getOperatorList(): Promise<unknown>;
  getTextContent(): Promise<{ items: (PdfTextItem | object)[] }>;
  commonObjs: { get(id: string): { name?: string } };
}

/**
 * Fonts used on each page of the PDF that are not in the allowed set, with the characters drawn in them.
 * Throws when pdf.js does not give a font's name: its own id for the font (`g_d0_f1`) says nothing about the face.
 */
export async function inspectFonts(
  pdfPath: string,
  cells: readonly { key: string; page: number; body: { x: number; y: number; w: number; h: number } }[] = [],
  pages?: ReadonlySet<number>,
  pageOffset = 0,
): Promise<FontFinding[]> {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as {
    getDocument(o: { data: Uint8Array; fontExtraProperties: boolean }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<PdfPageLike> }> };
  };
  // A font's name is one of the extra properties: pdf.js leaves it out unless asked.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(pdfPath)), fontExtraProperties: true }).promise;
  const found = new Map<string, FontFinding>();
  for (let n = 1; n <= doc.numPages; n++) {
    if (pages && !pages.has(n)) continue;
    const page = await doc.getPage(n);
    await page.getOperatorList(); // loads the page's fonts into commonObjs
    const height = page.view[3]! - page.view[1]!;
    const items = (await page.getTextContent()).items.filter((i): i is PdfTextItem => 'fontName' in i && i.str.trim() !== '');
    for (const it of items) {
      const { name } = page.commonObjs.get(it.fontName);
      if (name === undefined) throw new Error(`pdf.js gives no name for the font ${it.fontName} on page ${n + pageOffset}`);
      if (fontAllowed(name)) continue;
      const x = (it.transform[4]! * 96) / 72;
      const y = ((height - it.transform[5]!) * 96) / 72;
      const logical = n + pageOffset;
      const cell = cells.find((c) => c.page === logical && x >= c.body.x - 3 && x <= c.body.x + c.body.w + 3 && y >= c.body.y - 3 && y <= c.body.y + c.body.h + 3)?.key;
      const k = `${n}|${name}|${cell ?? ''}`;
      const cur = found.get(k) ?? { page: logical, font: name, chars: '', cell };
      for (const ch of it.str.replace(/\s/g, '')) if (!cur.chars.includes(ch)) cur.chars += ch;
      found.set(k, cur);
    }
  }
  return [...found.values()];
}

// ---------------------------------------------------------------------------------------------
// Allowlist, ratchet.

/** Filters, with reasons. Keep this list short and every entry explained; an entry is a decision. */
export const ALLOWLIST: readonly Allow[] = [
  { inv: 'escape', component: 'ActivityGrid', where: 'activity-grid > span', reason: 'month labels hang over the next, empty, week column; no other text is there to collide with (overlap still checks)' },
  { inv: 'spill', component: 'ActivityGrid', where: 'activity-grid > span', reason: 'same month labels: spill into the empty neighbouring column is the layout' },
  { inv: 'font', component: 'ColophonCard', reason: 'the section-mark watermark is set in the system serif stack on purpose (font-serif); which serif a machine has differs, so the font name is not a stable key' },
  { inv: 'spill', component: 'AnchorHeading', where: 'anchor-heading', reason: 'a heading box at tight leading: the descender of the last line sits 2px past the line box, painted and unclipped' },
  { inv: 'overlap', component: 'AppShell', where: 'app-shell-corner > span', reason: "the corner's mark, open: its first and last bars cross to make the close mark" },
  { inv: 'overlap', component: 'Combobox', where: 'combobox-input', reason: "the field's buttons are drawn over the padding its input keeps for them, so the whole box is the input" },
  { inv: 'overlap', component: 'DatePicker', where: 'date-picker-input', reason: "the calendar button is drawn over the padding its input keeps for it, as Combobox's are" },
];

// Filtered in the page, not here (each is a general rule, not a finding to list):
//   sr-only          absolute/fixed, <=1px, clipped: never painted
//   out of flow      position absolute/fixed/sticky boxes are placed on purpose (registration marks, badges); they
//                    are skipped for overlap, and scrollWidth overflow they cause is re-measured from in-flow content
//   scroll container overflow auto/scroll: overflowing is its job (and it does not print)
//   decorative clip  overflow hidden with no text inside (bars, rails, skeleton shimmer)
//   tight leading    vertical overflow under 0.25em of the largest font in the box (descenders, leading-none headings)
//   clipped text     an ellipsised or clipped line is intersected with its clip box before the overlap test
//   scaled plates    plates print under a transform: computed lengths are multiplied by rect/offset before comparing to rects

export function applyAllowlist(raw: readonly RawViolation[], allow: readonly Allow[] = ALLOWLIST): { violations: Violation[]; allowed: { v: Violation; reason: string }[] } {
  const violations: Violation[] = [];
  const allowed: { v: Violation; reason: string }[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const v: Violation = { ...r, ratchetKey: `${r.inv}|${r.component}|${r.where}` };
    const hit = allow.find((a) => (!a.inv || a.inv === v.inv) && (!a.component || a.component === v.component) && (!a.where || v.where.includes(a.where)));
    if (hit) allowed.push({ v, reason: hit.reason });
    else {
      // Same finding across rungs/states of one component collapses for the ratchet, not for the report.
      violations.push(v);
      seen.add(v.ratchetKey);
    }
  }
  return { violations, allowed };
}

/** Violations whose ratchet key is not in the recorded baseline: the only ones that should fail a build. */
export const newViolations = (violations: readonly Violation[], baseline: ReadonlySet<string>) => violations.filter((v) => !baseline.has(v.ratchetKey));

// ---------------------------------------------------------------------------------------------
// Node runner.

interface Page {
  goto(url: string): Promise<unknown>;
  emulateMedia(o: object): Promise<void>;
  evaluate<T>(fn: string | ((arg: never) => T), arg?: unknown): Promise<T>;
  pdf(o: object): Promise<Uint8Array>;
  addStyleTag(o: { content: string }): Promise<unknown>;
}
interface Browser {
  newPage(o: object): Promise<Page>;
  close(): Promise<void>;
}
export const playwright = () => createRequire(import.meta.url)('playwright') as { chromium: { launch(): Promise<Browser>; executablePath(): string } };

export function chromiumAvailable(): boolean {
  try {
    return existsSync(playwright().chromium.executablePath());
  } catch {
    return false;
  }
}

export const PAPER_W = 794;

export async function openPrintPage(browser: Browser, htmlPath: string, width = PAPER_W): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 1123 } });
  await page.goto(new URL(`file://${htmlPath}`).href);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate('document.fonts.ready');
  return page;
}

/** Page-side inspection, called with options. */
export const runLayout = (page: Page, opts: InspectOptions = {}): Promise<RawViolation[]> =>
  page.evaluate(`(${inspectLayout.toString()})(${JSON.stringify(opts)})`);

/** A font finding in the same shape as a layout violation, so one report and one ratchet cover both. */
export function fontViolations(found: readonly FontFinding[]): Violation[] {
  return found.map((f) => {
    const [component = '?', state = '?', rung = '?'] = (f.cell ?? '?/?/?').split('/');
    return {
      inv: 'font',
      component,
      state,
      rung,
      page: f.page,
      where: f.font.replace(/^[A-Z]{6}\+/, ''),
      detail: `${JSON.stringify(f.chars)} drawn in ${f.font}, outside the design system's fonts`,
      ratchetKey: `font|${component}|${f.font.replace(/^[A-Z]{6}\+/, '')}`,
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Mutation harness: inject a defect into a clean plate and ask whether the detector notices.

export type MutantKind = 'fixed-width' | 'nowrap-hidden' | 'flex-min-width' | 'negative-margin' | 'missing-font';

export interface MutantSpec {
  kind: MutantKind;
  css: string;
  /** Invariants any one of which counts as a kill. */
  kills: readonly Invariant[];
}

export const MUTANTS: readonly MutantSpec[] = [
  { kind: 'fixed-width', css: 'width:40px', kills: ['escape', 'spill', 'overlap'] },
  { kind: 'nowrap-hidden', css: 'white-space:nowrap;overflow:hidden', kills: ['escape', 'spill', 'truncation'] },
  { kind: 'flex-min-width', css: 'min-width:600px;flex:none', kills: ['escape', 'spill', 'overlap'] },
  { kind: 'negative-margin', css: 'margin-top:-14px;margin-left:-30px', kills: ['overlap', 'escape', 'spill'] },
  { kind: 'missing-font', css: "font-family:'NoSuchFamily9' !important", kills: ['font'] }, // ds-allow-form: a family that does not exist, to see it caught
];

export interface MutationResult {
  kind: MutantKind;
  cell: string;
  /** The injected defect really is one by direct measurement (independent of the detector). */
  effective: boolean;
  killed: boolean;
  by: Invariant[];
  target: string;
}

/** Page side. Mutates one element of one cell and says whether the defect is real by direct measurement. */
export function mutateCell(arg: { kind: MutantKind; css: string; cell: string }): { target: string; effective: boolean } | null {
  const cell = [...document.querySelectorAll<HTMLElement>('[data-component][data-state][data-rung]')].find((c) => `${c.dataset.component}/${c.dataset.state}/${c.dataset.rung}` === arg.cell);
  if (!cell) return null;
  const body = (cell.lastElementChild as HTMLElement | null) ?? cell;
  const visible = (e: HTMLElement) => {
    const r = e.getBoundingClientRect();
    for (let a: HTMLElement | null = e; a && a !== body.parentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.display === 'none' || s.visibility === 'hidden' || /absolute|fixed|sticky/.test(s.position)) return false;
    }
    return r.width > 4 && r.height > 4;
  };
  const els = [body, ...body.querySelectorAll<HTMLElement>('*')].filter((e) => !(e instanceof SVGElement) && !e.closest('svg') && visible(e));
  const ownText = (e: HTMLElement) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => (n.nodeValue ?? '').trim()).join(' ');
  const apply = (el: HTMLElement) => {
    const w = window as unknown as { __mut?: { el: HTMLElement; style: string | null } };
    w.__mut = { el, style: el.getAttribute('style') };
    el.setAttribute('style', `${el.getAttribute('style') ?? ''};${arg.css}`);
  };
  const name = (el: HTMLElement) => el.getAttribute('data-slot') ?? el.tagName.toLowerCase();
  const textBox = (e: HTMLElement) => {
    const rg = document.createRange();
    rg.selectNodeContents(e);
    return rg.getBoundingClientRect();
  };

  if (arg.kind === 'missing-font') {
    // A cell that prints no glyphs (Skeleton's placeholder bars, a Spinner whose only text is its
    // `sr-only` label) has no font to lose: skip it rather than count a mutant that cannot change
    // anything. Visible means the text's own box is bigger than the 1px an `sr-only` clip leaves.
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let painted = false;
    for (let n = walker.nextNode(); n && !painted; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || !(n.nodeValue ?? '').trim()) continue;
      const r = parent.getBoundingClientRect();
      painted = r.width > 1 && r.height > 1;
    }
    if (!painted) return null;
    // On each element, not in a stylesheet: a type role's font is important inside a cascade layer,
    // which beats any rule injected here, and the mutant would leave that text alone.
    const w = window as unknown as { __mutFont?: { el: Element; style: string | null }[] };
    w.__mutFont = [...body.querySelectorAll('*')].map((el) => ({ el, style: el.getAttribute('style') }));
    for (const { el, style } of w.__mutFont) el.setAttribute('style', `${style ? `${style};` : ''}${arg.css}`);
    return { target: 'all text', effective: true };
  }
  if (arg.kind === 'fixed-width' || arg.kind === 'nowrap-hidden') {
    const t = els.filter((e) => !/^(inline|contents)$/.test(getComputedStyle(e).display)).sort((a, b) => ownText(b).length - ownText(a).length)[0];
    if (!t || ownText(t).length < 12) return null;
    // Real defect by direct measurement: the text's own rect pokes out of the box that holds it,
    // and did not before. A fill clipped on purpose (a divider's rule) already pokes out; the
    // mutant adds nothing there.
    const pokesOut = () => {
      const tb = textBox(t);
      const tr = t.getBoundingClientRect();
      return tb.right > tr.right + 1 || tb.bottom > tr.bottom + 1;
    };
    const already = pokesOut();
    apply(t);
    const eff = !already && pokesOut();
    return { target: name(t), effective: eff };
  }
  if (arg.kind === 'flex-min-width') {
    // Not inside a scroll container: an item wider than one is what it scrolls, so it is no defect,
    // and the detector leaves it alone on purpose.
    const scrolled = (e: HTMLElement) => {
      for (let a = e.parentElement; a && a !== body.parentElement; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX)) return true;
      return false;
    };
    const t = els.find((e) => e.parentElement && e !== body && !scrolled(e) && /flex/.test(getComputedStyle(e.parentElement).display) && !/column/.test(getComputedStyle(e.parentElement).flexDirection) && ownText(e).length + (e.textContent ?? '').length > 3);
    if (!t) return null;
    apply(t);
    const r = t.getBoundingClientRect();
    return { target: name(t), effective: r.right > body.getBoundingClientRect().right + 2 || (t.parentElement!.scrollWidth > t.parentElement!.clientWidth + 2) };
  }
  // negative-margin: pull an in-flow element over its previous sibling.
  const t = els.find((e) => {
    const p = e.previousElementSibling as HTMLElement | null;
    return !!p && e !== body && visible(p) && !/inline$/.test(getComputedStyle(e).display) && !!(e.textContent ?? '').trim() && !!(p.textContent ?? '').trim();
  });
  if (!t) return null;
  const prev = t.previousElementSibling as HTMLElement;
  apply(t);
  const a = t.getBoundingClientRect();
  const b = prev.getBoundingClientRect();
  const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return { target: name(t), effective: ox > 3 && oy > 3 };
}

export function restoreMutant(): void {
  const w = window as unknown as { __mut?: { el: HTMLElement; style: string | null } };
  if (w.__mut) {
    if (w.__mut.style === null) w.__mut.el.removeAttribute('style');
    else w.__mut.el.setAttribute('style', w.__mut.style);
    w.__mut = undefined;
  }
  const f = window as unknown as { __mutFont?: { el: Element; style: string | null }[] };
  for (const { el, style } of f.__mutFont ?? []) {
    if (style === null) el.removeAttribute('style');
    else el.setAttribute('style', style);
  }
  f.__mutFont = undefined;
}

export interface RunMutationOptions {
  /** Cells to try per mutant, at most (one per component, first rung). */
  perMutant?: number;
  /** Cell geometry for the font mutant (collectGeometry from compendium.pdfcheck). */
  geometry?: readonly { key: string; page: number; body: { x: number; y: number; w: number; h: number } }[];
  /** Cells whose baseline already has findings of any kind; mutants are not planted there. */
  dirtyCells?: ReadonlySet<string>;
  tmpDir: string;
}

const kindsKey = (v: { inv: string; where: string }) => `${v.inv}|${v.where}`;

export async function runMutations(page: Page, o: RunMutationOptions): Promise<MutationResult[]> {
  const perMutant = o.perMutant ?? 10;
  const all = await page.evaluate<string[]>(() => {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const c of document.querySelectorAll<HTMLElement>('[data-component][data-state][data-rung]')) {
      if (seen.has(c.dataset.component!)) continue;
      seen.add(c.dataset.component!);
      keys.push(`${c.dataset.component}/${c.dataset.state}/${c.dataset.rung}`);
    }
    return keys;
  });
  const clean = all.filter((k) => !o.dirtyCells?.has(k));
  const results: MutationResult[] = [];
  const mutate = (arg: object) => page.evaluate<{ target: string; effective: boolean } | null>(`(${mutateCell.toString()})(${JSON.stringify(arg)})`);
  const restore = () => page.evaluate(`(${restoreMutant.toString()})()`);
  for (const m of MUTANTS) {
    // Count only mutants that are real defects: which cells come first depends on the
    // compendium's order, and a run of cells whose text happens to fit would otherwise
    // leave a kind with nothing effective. Attempts stay bounded.
    let done = 0;
    let tried = 0;
    for (const cell of clean) {
      if (done >= perMutant || tried >= perMutant * 4) break;
      if (m.kind === 'missing-font' && !o.geometry?.some((g) => g.key === cell)) continue;
      const before = new Set((await runLayout(page, { only: cell })).map(kindsKey));
      const hit = await mutate({ kind: m.kind, css: m.css, cell });
      if (!hit) continue;
      tried++;
      if (hit.effective) done++;
      let by: Invariant[] = [];
      if (m.kind === 'missing-font') {
        const pageNo = o.geometry!.find((g) => g.key === cell)!.page;
        const pdfPath = `${o.tmpDir}/mut-font.pdf`;
        const bytes = await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true, pageRanges: String(pageNo) });
        void bytes;
        const found = await inspectFonts(pdfPath, o.geometry, undefined, pageNo - 1);
        if (found.some((f) => f.cell === cell)) by = ['font'];
      } else {
        const after = await runLayout(page, { only: cell });
        by = [...new Set(after.filter((v) => !before.has(kindsKey(v))).map((v) => v.inv))];
      }
      await restore();
      results.push({ kind: m.kind, cell, effective: hit.effective, killed: by.some((i) => m.kills.includes(i)), by, target: hit.target });
    }
  }
  return results;
}

/** Control: a harmless style on the same targets must add no violations (false-positive rate of the harness itself). */
export async function runControls(page: Page, dirtyCells: ReadonlySet<string>, n = 10): Promise<{ cell: string; added: string[] }[]> {
  const all = await page.evaluate<string[]>(() => {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const c of document.querySelectorAll<HTMLElement>('[data-component][data-state][data-rung]')) {
      if (seen.has(c.dataset.component!)) continue;
      seen.add(c.dataset.component!);
      keys.push(`${c.dataset.component}/${c.dataset.state}/${c.dataset.rung}`);
    }
    return keys;
  });
  const out: { cell: string; added: string[] }[] = [];
  for (const cell of all.filter((k) => !dirtyCells.has(k))) {
    if (out.length >= n) break;
    const before = new Set((await runLayout(page, { only: cell })).map(kindsKey));
    const hit = await page.evaluate<unknown>(`(${mutateCell.toString()})(${JSON.stringify({ kind: 'fixed-width', css: 'outline:1px solid red;color:inherit', cell })})`);
    if (!hit) continue;
    const after = await runLayout(page, { only: cell });
    await page.evaluate(`(${restoreMutant.toString()})()`);
    out.push({ cell, added: after.map(kindsKey).filter((k) => !before.has(k)) });
  }
  return out;
}
