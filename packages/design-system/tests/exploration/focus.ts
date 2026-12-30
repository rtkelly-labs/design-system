/**
 * What must hold for the keyboard on any story, whatever is pressed, clicked or pointed at.
 *
 * Bombadil runs this against the built Storybook (`pnpm test:explore`). It picks the actions at
 * random in a real browser, and checks each property after every one. Nothing here is written for
 * one component, so any story can be given to it.
 */

import { always, next } from '@antithesishq/bombadil';
import { actions, extract, weighted } from '@antithesishq/bombadil/browser';
import { clicks, scroll, waitOnce } from '@antithesishq/bombadil/browser/defaults/actions';
import { did } from './did.ts';

export { noConsoleErrors, noUncaughtExceptions, noUnhandledPromiseRejections } from '@antithesishq/bombadil/browser/defaults/properties';

/**
 * An element as something two states can compare: its place in the document. A tree row is its own
 * id instead, because rows arrive above it and a live row's label carries its duration.
 */
const identify = (element: Element): string => {
  const id = element.getAttribute('data-run-id') ?? element.getAttribute('data-span-id');
  const tree = element.closest('[role="tree"]');
  if (id !== null && tree && tree !== element) return `${identify(tree)} row ${id}`;
  const label = element.getAttribute('aria-label') ?? element.textContent ?? '';
  const place = [];
  for (let at: Element | null = element; at?.parentElement; at = at.parentElement) place.unshift([...at.parentElement.children].indexOf(at));
  return `${element.tagName} ${place.join('.')} ${label.slice(0, 40)}`;
};

/** Which element has focus. `null` is the page itself. */
const focus = extract(({ document }) => {
  const at = document.activeElement;
  return !at || at === document.body ? null : identify(at);
});

/** Everything that could have it. */
const focusable = extract(({ document }) =>
  [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].map(identify));

/** With one tab stop on the page, Tab from it comes back round to it. */
const canTab = extract(({ document }) =>
  [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
    .filter((at) => at.checkVisibility() && !at.matches(':disabled, [tabindex="-1"]')).length > 1);

const ARROWS_HOME_END = [35, 36, 37, 38, 39, 40];
const isArrow = () => ARROWS_HOME_END.some((code) => did.current === `key ${code}`);
const isPassive = () => ['Hover', 'Wait', 'Scroll'].includes(did.current);

/**
 * Pointing, scrolling and waiting are not requests to move focus, so nothing may take it. When the
 * element that had it goes, it has to land somewhere.
 */
export const focusIsNeverTaken = always(() => {
  const before = focus.current;
  return next(() => !isPassive() || focus.current === before || (before !== null && !focusable.current.includes(before)));
});

/** An arrow, Home or End moves focus within a widget. It never drops it on the page. */
export const arrowsKeepFocus = always(() => {
  const before = focus.current;
  return next(() => !isArrow() || before === null || focus.current !== null);
});

/** A date or a time is one element with a stop for each of its parts, and Tab goes through them. */
const hasParts = extract(({ document }) => document.activeElement?.matches('input[type="date"], input[type="datetime-local"], input[type="time"]') ?? false);

/** Tab leaves where it was: no keyboard trap (WCAG 2.1.2). From the last stop it leaves the page. */
export const tabMovesOn = always(() => {
  const before = hasParts.current ? null : focus.current;
  return next(() => did.current !== 'key 9' || before === null || !canTab.current || focus.current !== before);
});

/** A tree is one stop in the tab order (WAI-ARIA APG, tree view). */
const stops = extract(({ document }) =>
  [...document.querySelectorAll('[role="tree"]')]
    .filter((tree) => tree.querySelector('[role="treeitem"]'))
    .map((tree) => tree.querySelectorAll('[role="treeitem"][tabindex="0"]').length));
export const treeIsOneTabStop = always(() => stops.current.every((count) => count === 1));

const targets = extract(({ document }) =>
  [...document.querySelectorAll('[role="treeitem"], [data-slot="service-map-node"], [data-slot="alert-list-row"]')].slice(0, 30).map((item) => {
    const { x, y, width, height } = item.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2, name: item.getAttribute('aria-label') };
  }).filter(({ x, y }) => x > 0 && y > 0 && y < 700));

const fingerprint = (accessibleName: string | null) => ({ testId: null, id: null, role: null, accessibleName, tag: '', href: null, nameAttr: null, placeholder: null, inputType: null, textContent: null, structuralPath: null });

const keys = actions(() => [9, ...(focus.current === null ? [] : [...ARROWS_HOME_END, 13])].map((code) => ({ PressKey: { code } })));
const back = actions(() => (focus.current === null ? [] : [{ PressKey: { code: 9, shift: true } }]));
const pointAt = actions(() => targets.current.map(({ x, y, name }) => ({ Hover: { fingerprint: fingerprint(name), point: { x: [x, x], y: [y, y] } } })));

export const explore = weighted([[6, keys], [2, back], [2, pointAt], [2, clicks], [1, scroll], [1, waitOnce]]);
