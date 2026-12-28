/** What can be measured as wrong in a drawing: something wider than its box, or controls of two heights on one line. */

/** What is a box of the control scale (ADR 0011), as the package's own check has it. */
const CONTROLS = '[data-slot="button"], [data-slot="field-control"], [data-slot="select-trigger"], [data-slot="pagination-page"], [data-slot="segmented-control"] [role="radiogroup"], [data-slot="tabs-list"]';
const ROWS = '[data-slot="inline"], [data-slot="toolbar"]';
const NEAR = 1;
/** How far a pressed control moves into its shadow, which is past its box on purpose. */
const PRESS = 4;

const called = (element: Element) => {
  const slot = element.closest('[data-slot]')?.getAttribute('data-slot') ?? element.tagName.toLowerCase();
  const text = (element.textContent || element.getAttribute('aria-label') || element.getAttribute('placeholder') || '').trim();
  return text ? `${slot} “${text.length > 24 ? `${text.slice(0, 24)}…` : text}”` : slot;
};

/** What has something in it wider than itself, and neither scrolls nor cuts it off. */
function spills(root: Element): string[] {
  const out = [root, ...root.querySelectorAll('*')].filter((one) => one.clientWidth > 0 && one.scrollWidth > one.clientWidth + PRESS && getComputedStyle(one).overflowX === 'visible');
  // The innermost ones: what is around them spills only because they do.
  const inner = out.filter((one) => !out.some((other) => other !== one && one.contains(other)));
  return inner.slice(0, 3).map((one) => `${called(one)} spills over its edge by ${one.scrollWidth - one.clientWidth}px`);
}

function heights(root: Element): string[] {
  const rows = [...root.querySelectorAll(ROWS)].filter((row) => !row.parentElement?.closest(ROWS));
  return rows.flatMap((row) => {
    const controls = [...row.querySelectorAll(CONTROLS)].map((one) => ({ one, box: one.getBoundingClientRect() })).filter(({ box }) => box.height > 0);
    for (const a of controls) {
      const b = controls.find(({ one, box }) => !a.one.contains(one) && !one.contains(a.one) && box.top < a.box.bottom && a.box.top < box.bottom && Math.abs(box.height - a.box.height) > NEAR);
      if (b) return [`${called(a.one)} is ${Math.round(a.box.height)}px high beside ${called(b.one)} at ${Math.round(b.box.height)}px`];
    }
    return [];
  });
}

export const find = (root: Element): string[] => [...new Set([...spills(root), ...heights(root)])];
