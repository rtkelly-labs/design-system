import type { Page } from '@playwright/test';

/** WCAG 2.5.5's side, in CSS pixels, less half a pixel for a fractional layout. */
const SIDE = 43.5;

/**
 * Controls that stay under 44px with Large targets on, by `data-slot`, and why.
 * A link or button laid out `inline` is left out without a line here: its size
 * is its line's, which WCAG 2.5.5 exempts.
 */
const EXEMPT: Record<string, string> = {
  'inline-action': 'Underlined text inside a sentence or a table cell',
  'tabs-close': 'Hidden until its tab is hovered or selected; `Delete` closes the tab',
};

const CONTROLS = [
  'button', 'a[href]', 'summary', 'select', 'textarea', 'input:not([type=hidden])',
  ...['button', 'radio', 'tab', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'option', 'treeitem', 'checkbox', 'switch', 'combobox', 'slider']
    .map((role) => `[role=${role}]`),
].join(',');

/**
 * Turns the reader's Large targets setting on, and names each control in `scope`
 * whose press area is still under 44px on either side. Turns it off again.
 *
 * The area is what takes the press, not what is drawn: a checkbox keeps its box
 * and answers from the 44px around it, so a side drawn smaller is asked of the
 * page 21px each way from the control's middle.
 */
export async function smallTargets(page: Page, scope: string): Promise<string[]> {
  return page.evaluate(({ scope, controls, side, exempt }) => {
    const root = document.documentElement;
    const before = root.getAttribute('data-a11y-targets');
    root.setAttribute('data-a11y-targets', 'large');
    // A story's first line can lie too close to the edge for the 44px round it to fit the window.
    const padding = document.body.style.padding;
    document.body.style.padding = '44px';
    const small = new Set<string>();
    for (const control of document.querySelectorAll<HTMLElement>(`:is(${scope}) :is(${controls})`)) {
      const slot = control.closest<HTMLElement>('[data-slot]')?.dataset.slot ?? control.tagName.toLowerCase();
      if (
        exempt.includes(slot) || control.matches(':disabled,[aria-disabled=true]') || control.closest('[aria-hidden=true],[inert]')
        || !control.checkVisibility({ visibilityProperty: true }) || getComputedStyle(control).display === 'inline'
      ) continue;
      const drawn = control.getBoundingClientRect();
      // `sr-only`, and the native input Base UI keeps behind a checkbox.
      if (drawn.width <= 2 || drawn.height <= 2) continue;
      // A slider's input lies inside the thumb that takes the press.
      const press = control.matches('input[type=range]') ? control.closest('[data-slot=slider-thumb]') ?? control : control;
      press.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const { x, y, width, height } = press.getBoundingClientRect();
      const takes = (dx: number, dy: number) => {
        const at = document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy);
        const label = at?.closest('label');
        return !!at && (press.contains(at) || !!label && (label.contains(control) || label.control === control));
      };
      const wide = width >= side || (takes(-21, 0) && takes(21, 0));
      const tall = height >= side || (takes(0, -21) && takes(0, 21));
      if (!wide || !tall) small.add(`${slot} <${control.tagName.toLowerCase()}> ${Math.round(width)}x${Math.round(height)}`);
    }
    document.body.style.padding = padding;
    if (before === null) root.removeAttribute('data-a11y-targets');
    else root.setAttribute('data-a11y-targets', before);
    return [...small];
  }, { scope, controls: CONTROLS, side: SIDE, exempt: Object.keys(EXEMPT) });
}
