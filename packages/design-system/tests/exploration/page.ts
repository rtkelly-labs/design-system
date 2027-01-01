/**
 * What must hold for any page, whatever it shows and whatever was done to it. Each has a second to
 * come right, because a popup that is still opening is not a fault.
 */

import { always, eventually, now } from '@antithesishq/bombadil';
import { extract } from '@antithesishq/bombadil/browser';
import { buried, SETTLE } from './settled.ts';

const soon = (holds: () => boolean) => always(now(holds).or(eventually(holds).within(SETTLE, 'milliseconds')));

const shown = extract(({ document }) => {
  const { classList } = document.body;
  if (classList.contains('sb-show-errordisplay')) return `error: ${document.querySelector('#error-message')?.textContent?.slice(0, 300) ?? ''}`;
  if (classList.contains('sb-show-nopreview')) return 'no story';
  return 'the story';
});

/** A component that throws takes the page with it, and Storybook draws the error in its place. */
export const storyStaysUp = always(() => shown.current === 'the story');

const wide = extract(({ document }) => {
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) return null;
  // The innermost few that reach past the edge. Not what is in something that scrolls by itself, unless that is
  // all there is: a positioned element gets out of a frame that is not positioned.
  const past = [...document.querySelectorAll('#storybook-root *, body > :not(#storybook-root, .sb-wrapper) *')].filter((at) => at.getBoundingClientRect().right + document.documentElement.scrollLeft > clientWidth + 1);
  const scrolls = (at: Element | null): boolean => at !== null && at !== document.body && (getComputedStyle(at).overflowX !== 'visible' || scrolls(at.parentElement));
  const widest = past.filter((at) => !scrolls(at.parentElement) && !past.some((inside) => inside !== at && at.contains(inside) && !scrolls(inside.parentElement)));
  const loose = past.filter((at) => ['absolute', 'fixed'].includes(getComputedStyle(at).position));
  return { page: clientWidth, content: scrollWidth, past: (widest.length ? widest : loose).slice(0, 4).map((at) => at.outerHTML.slice(0, 160)) };
});

/** The page never scrolls sideways (WCAG 1.4.10). What is wider than it scrolls inside its own frame. */
export const pageIsNotWider = soon(() => wide.current === null);

const cut = extract(({ document }) =>
  [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]')]
    .filter((popup) => popup.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !popup.closest('[aria-hidden="true"], [inert]'))
    .map((popup) => ({ box: popup.getBoundingClientRect(), popup }))
    .filter(({ box }) => box.width > 1 && (box.left < -1 || box.right > document.documentElement.clientWidth + 1))
    .map(({ box, popup }) => ({ role: popup.getAttribute('role'), name: (popup.getAttribute('aria-label') ?? popup.textContent ?? '').slice(0, 60), left: Math.round(box.left), right: Math.round(box.right) })));

/** What opens is on the screen from side to side. */
export const popupIsOnScreen = soon(() => cut.current.length === 0);

const unnamed = extract(({ document }) =>
  [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="treeitem"]')]
    .filter((at) => at.checkVisibility() && !at.closest('[aria-hidden="true"], [inert], .sb-wrapper'))
    .filter((at) => {
      const by = (at.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join('');
      const labels = [...((at as HTMLInputElement).labels ?? [])].map((label) => label.textContent ?? '').join('');
      const drawn = [...at.querySelectorAll('img[alt], [aria-label], svg title')].map((inside) => inside.getAttribute('alt') ?? inside.getAttribute('aria-label') ?? inside.textContent ?? '').join('');
      const value = at.matches('input[type="submit"], input[type="button"], input[type="reset"]') ? (at as HTMLInputElement).value : '';
      const text = at.matches('input, select, textarea') ? '' : (at.textContent ?? '');
      return !`${at.getAttribute('aria-label') ?? ''}${by}${labels}${drawn}${value}${text}${at.title}${at.getAttribute('placeholder') ?? ''}`.trim();
    })
    .map((at) => at.outerHTML.slice(0, 160)));

/** Everything that can be pressed or filled in says what it is (WCAG 4.1.2). */
export const controlsHaveNames = soon(() => unnamed.current.length === 0);

const astray = extract(({ document }) =>
  ['aria-labelledby', 'aria-describedby', 'aria-activedescendant'].flatMap((name) =>
    [...document.querySelectorAll(`#storybook-root [${name}], body > :not(#storybook-root, .sb-wrapper) [${name}]`)].flatMap((at) =>
      (at.getAttribute(name) ?? '').split(/\s+/).filter((id) => id && !document.getElementById(id)).map((id) => `${at.tagName.toLowerCase()} ${name}="${id}"`))));

/** A name, a description or a highlight that points at an element points at one that is there. */
export const referencesResolve = soon(() => astray.current.length === 0);

const twice = extract(({ document }) => {
  const ids = [...document.querySelectorAll('#storybook-root [id], body > :not(#storybook-root, .sb-wrapper) [id]')].filter((at) => !at.closest('svg')).map((at) => at.id);
  return [...new Set(ids.filter((id, index) => id && ids.indexOf(id) !== index))];
});

/** No two elements share an id, or a label belongs to whichever is first. */
export const idsAreUnique = soon(() => twice.current.length === 0);

/** Focus is never left on something a screen reader has been told is not there. */
export const focusIsNotBuried = soon(() => buried.current === null);
