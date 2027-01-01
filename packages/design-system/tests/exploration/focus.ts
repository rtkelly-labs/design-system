/**
 * What must hold for the keyboard on any story, whatever is pressed, clicked or pointed at.
 *
 * Bombadil runs this against the built Storybook (`pnpm test:explore`). It picks the actions at
 * random in a real browser, and checks each property after every one. Nothing here is written for
 * one component, so any story can be given to it.
 */

import { always, eventually, next, now } from '@antithesishq/bombadil';
import { actions, extract, weighted } from '@antithesishq/bombadil/browser';
import { clicks, scroll, waitOnce } from '@antithesishq/bombadil/browser/defaults/actions';
import { did } from './did.ts';
import { keepStill, lost, moving, SETTLE } from './settled.ts';

export * from './page.ts';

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
const isPassive = () => ['Hover', 'Wait', 'Scroll'].includes(did.current);

/** Focus is in something that opens over the page, or on what opened it. */
const atPopup = extract(({ document }) =>
  document.activeElement?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [aria-haspopup], [aria-expanded], [data-base-ui-focus-guard]') != null);

/**
 * Pointing, scrolling and waiting are not requests to move focus, so nothing may take it. A popup takes
 * it as it opens and gives it back as it closes, a moment after it was asked to.
 */
export const focusIsNeverTaken = always(() => {
  const before = { focus: focus.current, atPopup: atPopup.current };
  return next(() => !isPassive() || focus.current === before.focus || focus.current === null || before.atPopup || atPopup.current
    || (before.focus !== null && !focusable.current.includes(before.focus)));
});

/** When what had focus goes, focus lands somewhere within a second. It is never left on the page. */
export const focusComesBack = always(now(() => lost.current === null).or(eventually(() => lost.current === null).within(SETTLE, 'milliseconds')));

/** A date, a time or a frame is one element with stops inside it, and Tab goes through them. A colour's own picker takes the keys. */
const hasParts = extract(({ document }) => document.activeElement?.matches('input[type="date"], input[type="datetime-local"], input[type="time"], input[type="color"], iframe') ?? false);

/** Tab leaves where it was: no keyboard trap (WCAG 2.1.2). From the last stop it leaves the page. */
export const tabMovesOn = always(() => {
  const before = hasParts.current || moving.current ? null : focus.current;
  return next(() => did.current !== 'key 9' || before === null || !canTab.current || moving.current || focus.current !== before);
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

const still = actions(() => ['Wait' as const]).when(keepStill);

export const explore = weighted([[1, still], [1, weighted([[6, keys], [2, back], [2, pointAt], [2, clicks], [1, scroll], [1, waitOnce]]).when(() => !keepStill())]]);
