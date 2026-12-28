import type { Page } from '@playwright/test';
import { CONTROL_SIZES, MEDIA_DEFINITIONS } from '../src/theme/media';

/**
 * The control-row detector (ADR 0011): controls that share a line share a
 * border-box height and a centre line, and whatever sits beside them — a
 * label, a badge, a toggle — sits on that centre line.
 *
 * It measures rendered boxes, so it needs a browser, and it compares elements
 * rendered in the same page — no baseline, nothing committed (ADR 0009). It is
 * the structural half of the rule; `media.test.ts` and the component unit
 * tests hold the arithmetic half (every control's root takes a step of the
 * scale).
 *
 * A row is any element carrying `data-control-row`, whose value is what the
 * row is expected to do: `aligned` rows must produce no findings, `flagged`
 * rows must produce at least one. The flagged rows are real layouts that are
 * known to misalign — the check catching them is what shows it is measuring
 * something. `wraps` rows must wrap onto more than one line and keep each line
 * aligned: the phone case, where wrapping is right and misalignment still is not.
 *
 * Two more attributes say what else a row must hold (ADR 0012):
 *
 * - `data-expect-step="sm"` — every control is that step's *absolute* height.
 *   A row whose container declares the step would still agree with itself if
 *   inheritance broke and every control fell back to `md`; this is what fails.
 * - `data-row-wraps` — the row may wrap without that being a finding: for the
 *   flagged twin of a `wraps` row, which must be caught for something else.
 * - `data-row-mode="baseline"` — marks in running text: the row's direct
 *   children must share a first text baseline, measured on a zero-height probe
 *   placed in the text itself, not on boxes.
 */

/** Each step's border-box height on the web Medium, in CSS pixels. */
export const STEP_PX: Record<string, number> = Object.fromEntries(
  CONTROL_SIZES.map((size) => [size, MEDIA_DEFINITIONS.web.control[size].height * 16]),
);

/**
 * What counts as a control: an element drawn as a box of the control scale.
 * Matched by `data-slot`, the contract `pnpm check:slots` holds, so the check
 * measures the components as shipped rather than anything a story marks up.
 */
export const CONTROL_SLOTS = [
  'button',
  'field-control',
  'select-trigger',
  'segmented-control-choices',
  'filter-bar-field',
  'time-range-presets',
  'pagination-end',
  'pagination-page',
  'pagination-status',
  // A tab strip is not on the scale yet (ADR 0011, 0012); measured so a row
  // that puts one beside buttons is caught rather than skipped.
  'tabs-list',
] as const;

/** Controls whose text is the control's own type step, so whose font size must agree. */
export const TYPED_SLOTS = ['button', 'field-control', 'select-trigger'] as const;

/** Controls whose text is set on a part inside the frame, so that is where its size is read. */
export const TYPED_PARTS: Record<string, string> = { 'segmented-control-choices': '[role="radio"]' };

/**
 * What sits beside controls and must share their centre line without sharing
 * their height: field labels placed beside, marks, and the boolean controls.
 */
export const MARK_SLOTS = ['field-label', 'badge', 'tag', 'checkbox', 'switch', 'status-mark', 'id-chip'] as const;

/** Marks that are not slots: a page or panel title on a toolbar's line. */
export const MARK_SELECTORS = ['[data-shape="title"]'] as const;

/** Half a pixel either way: the most a centred box can be off by and still be centred. */
export const TOLERANCE = 0.5;

export interface Measured {
  slot: string;
  text: string;
  top: number;
  height: number;
  centre: number;
  fontSize: number;
  /** The centre of the control's first child box — its label — if it has one. */
  labelCentre: number | null;
}

export interface RowReport {
  name: string;
  expect: 'aligned' | 'flagged' | 'wraps';
  /** The step every control must be, when the row declares one. */
  step: string | null;
  mode: 'centre' | 'baseline';
  /** Lines in the row, after wrapping, each with what it measured. */
  lines: { controls: Measured[]; marks: Measured[] }[];
  /** Baseline rows: each direct child's first text baseline. */
  baselines: { text: string; baseline: number }[];
  findings: string[];
}

/**
 * Measure every `[data-control-row]` in the page. Runs in the browser; the
 * findings are computed here too, so a reader of the JSON sees the numbers
 * each verdict came from.
 */
export async function measureControlRows(page: Page): Promise<RowReport[]> {
  return page.evaluate(
    ({ controlSlots, typedSlots, typedParts, markSlots, markSelectors, tolerance, stepPx }) => {
      const controlSelector = controlSlots.map((s) => `[data-slot="${s}"]`).join(',');
      const markSelector = [...markSlots.map((s) => `[data-slot="${s}"]`), ...markSelectors].join(',');

      /**
       * The first text baseline of an element: its first non-blank text node is
       * wrapped, for the measurement only, in an inline span with a zero-height
       * inline-block before it. That probe sits on the text's own line, so its
       * bottom edge is the baseline, whatever the element's font, box or display.
       */
      const baselineOf = (el: Element): number | null => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => ((n.textContent ?? '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
        });
        const text = walker.nextNode();
        if (!text || !text.parentNode) return null;
        const wrapper = document.createElement('span');
        const probe = document.createElement('span');
        probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
        text.parentNode.insertBefore(wrapper, text);
        wrapper.append(probe, text);
        const baseline = probe.getBoundingClientRect().bottom;
        wrapper.parentNode?.insertBefore(text, wrapper);
        wrapper.remove();
        return baseline;
      };

      const visible = (el: Element) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      };

      // Layout, not a press state: the current page and a pending button sit
      // translated into their shadow on purpose, and that offset is not a
      // misalignment. Only the element's own translation is taken out.
      const translatedY = (el: Element) => {
        const style = getComputedStyle(el);
        let dy = 0;
        if (style.translate && style.translate !== 'none') dy += parseFloat(style.translate.split(' ')[1] ?? '0') || 0;
        if (style.transform && style.transform !== 'none') dy += new DOMMatrix(style.transform).f;
        return dy;
      };

      const measure = (el: Element): Measured => {
        const part = typedParts[el.getAttribute('data-slot') ?? ''];
        const raw = el.getBoundingClientRect();
        const dy = translatedY(el);
        const box = { top: raw.top - dy, height: raw.height };
        // Only a typed control's first child is its label: a button's label
        // span, a select's value. A filter bar's first child is a hidden label.
        const child = typedSlots.includes(el.getAttribute('data-slot') ?? '') ? el.firstElementChild : null;
        const childRaw = child && visible(child) ? child.getBoundingClientRect() : null;
        const childBox = childRaw ? { top: childRaw.top - dy, height: childRaw.height } : null;
        return {
          slot: el.getAttribute('data-slot') ?? '',
          text: (el.textContent ?? '').trim().slice(0, 24) || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '',
          top: box.top,
          height: box.height,
          centre: box.top + box.height / 2,
          fontSize: parseFloat(getComputedStyle((part && el.querySelector(part)) || el).fontSize),
          labelCentre: childBox ? childBox.top + childBox.height / 2 : null,
        };
      };

      const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
      const fmt = (n: number) => Math.round(n * 100) / 100;
      const describe = (m: Measured) => `${m.slot} "${m.text}"`;

      return [...document.querySelectorAll('[data-control-row]')].map((row) => {
        const name = row.getAttribute('data-row-name') ?? '(unnamed row)';
        const declared = row.getAttribute('data-control-row');
        const expect = declared === 'flagged' ? 'flagged' : declared === 'wraps' ? 'wraps' : 'aligned';
        const step = row.getAttribute('data-expect-step');
        // A flagged twin of a wrapping row may wrap too: what it is flagged for
        // has to be something other than the wrapping.
        const mayWrap = expect === 'wraps' || row.hasAttribute('data-row-wraps');
        const mode = row.getAttribute('data-row-mode') === 'baseline' ? 'baseline' : 'centre';

        if (mode === 'baseline') {
          // Running text: the words line up, not the boxes. Measured on the
          // row's direct children; the row is the line.
          const baselines = [...row.children]
            .filter(visible)
            .map((child) => ({ text: (child.textContent ?? '').trim().slice(0, 24), baseline: baselineOf(child) }))
            .filter((b): b is { text: string; baseline: number } => b.baseline !== null);
          const findings: string[] = [];
          if (baselines.length < 2) findings.push('fewer than two baselines measured');
          else {
            const values = baselines.map((b) => b.baseline);
            if (spread(values) > tolerance) {
              findings.push(`baselines differ: ${baselines.map((b) => `"${b.text}" ${fmt(b.baseline)}`).join(', ')}`);
            }
          }
          return { name, expect, step, mode, lines: [], baselines, findings };
        }

        // A control nested in another (a button inside a filter bar) is part
        // of its parent's box, not a peer on the line.
        const controls = [...row.querySelectorAll(controlSelector)]
          .filter((el) => visible(el) && !el.parentElement?.closest(controlSelector))
          .map(measure);
        const marks = [...row.querySelectorAll(markSelector)]
          .filter((el) => visible(el) && !el.closest(controlSelector))
          // A boolean control's label contains the control; measure the box.
          .filter((el) => !(el.getAttribute('data-slot') === 'field-label' && el.querySelector(markSelector)))
          .map(measure);

        // Lines: controls whose vertical extents overlap are on one line.
        const lines: { controls: Measured[]; marks: Measured[] }[] = [];
        for (const c of [...controls].sort((a, b) => a.top - b.top)) {
          const line = lines.find((l) =>
            l.controls.some((o) => c.top < o.top + o.height && o.top < c.top + c.height),
          );
          if (line) line.controls.push(c);
          else lines.push({ controls: [c], marks: [] });
        }
        // A field label that overlaps no line is stacked above its field and is
        // not a peer of the controls. Any other mark off every line has wrapped
        // away from them, which is a finding rather than something to skip.
        const stray: Measured[] = [];
        for (const m of marks) {
          const line = lines.find((l) =>
            l.controls.some((o) => m.top < o.top + o.height && o.top < m.top + m.height),
          );
          if (line) line.marks.push(m);
          else if (m.slot !== 'field-label') stray.push(m);
        }

        const findings: string[] = [];
        if (controls.length === 0) findings.push('no controls measured');
        // Every row is written to sit on one line at the desktop viewport. A
        // row that wraps compares each control with itself and proves nothing.
        for (const m of stray) findings.push(`${describe(m)} sits on no line of controls`);
        if (!mayWrap && lines.length > 1) {
          findings.push(`wraps onto ${lines.length} lines: ${lines.map((l) => l.controls.map(describe).join(' + ')).join(' / ')}`);
        }
        if (expect === 'wraps' && lines.length < 2) {
          findings.push('was written to wrap at this width and sits on one line, so it proves nothing about wrapping');
        }
        if (step !== null) {
          const want = stepPx[step];
          for (const c of controls) {
            if (Math.abs(c.height - want) > tolerance) {
              findings.push(`${describe(c)} is ${fmt(c.height)}px, not the declared ${step} step's ${want}px`);
            }
          }
        }
        lines.forEach((line, index) => {
          const at = lines.length > 1 ? ` (line ${index + 1})` : '';
          const heights = line.controls.map((c) => c.height);
          if (spread(heights) > tolerance) {
            findings.push(
              `heights differ${at}: ${line.controls.map((c) => `${describe(c)} ${fmt(c.height)}px`).join(', ')}`,
            );
          }
          const centres = line.controls.map((c) => c.centre);
          if (spread(centres) > tolerance) {
            findings.push(
              `centres differ${at}: ${line.controls.map((c) => `${describe(c)} ${fmt(c.centre)}`).join(', ')}`,
            );
          }
          const centre = centres.reduce((a, b) => a + b, 0) / centres.length;
          for (const m of line.marks) {
            if (Math.abs(m.centre - centre) > tolerance) {
              findings.push(`${describe(m)} is ${fmt(m.centre - centre)}px off the line's centre${at}`);
            }
          }
          const typed = line.controls.filter((c) => typedSlots.includes(c.slot) || c.slot in typedParts);
          if (typed.length > 1 && spread(typed.map((c) => c.fontSize)) > 0) {
            findings.push(`type sizes differ${at}: ${typed.map((c) => `${describe(c)} ${c.fontSize}px`).join(', ')}`);
          }
          for (const c of line.controls) {
            if (c.labelCentre !== null && Math.abs(c.labelCentre - c.centre) > tolerance) {
              findings.push(`${describe(c)}'s label is ${fmt(c.labelCentre - c.centre)}px off its own centre`);
            }
          }
        });

        return { name, expect, step, mode, lines, baselines: [], findings };
      });
    },
    {
      controlSlots: [...CONTROL_SLOTS] as string[],
      typedSlots: [...TYPED_SLOTS] as string[],
      typedParts: TYPED_PARTS,
      markSlots: [...MARK_SLOTS] as string[],
      markSelectors: [...MARK_SELECTORS] as string[],
      tolerance: TOLERANCE,
      stepPx: STEP_PX,
    },
  );
}

/** The stories the check measures. Not `id:` keys: the edge gate counts those in `visual.spec.ts`. */
export const CONTROL_ROW_STORIES = [
  'foundations-control-rows--scale',
  'foundations-control-rows--composites',
  'foundations-control-rows--pagination-row',
  'foundations-control-rows--sample-rows',
  'foundations-control-rows--composition',
  'foundations-control-rows--in-context',
  'foundations-control-rows--phone',
] as const;

/** Stories measured at a phone's width (the owner reviews at ~390px), not the desktop's. */
export const PHONE_STORIES: readonly string[] = ['foundations-control-rows--phone'];
