/**
 * What must hold for any page, whatever it shows and whatever was done to it. What a component decides by
 * itself has a few frames to be right (`PROMPT`). What waits for a size or for data has a second.
 */

import { always, eventually, now } from '@antithesishq/bombadil';
import { extract } from '@antithesishq/bombadil/browser';
import { buried, clock, isDrawn, late, POPUP, PROMPT, SETTLE } from './settled.ts';
import './timeline.ts';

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

const unnamed = extract(({ document }) => {
  // Not what is hidden from a screen reader, or from everyone.
  const said = (at: Node): string => {
    if (at.nodeType === 3) return at.textContent ?? '';
    if (at.nodeType !== 1) return '';
    const element = at as Element;
    if (element.matches('[aria-hidden="true"]') || !element.checkVisibility({ visibilityProperty: true })) return '';
    return element.getAttribute('aria-label') ?? element.getAttribute('alt') ?? [...element.childNodes].map(said).join('');
  };
  // A label that is hidden as a whole still gives its name to what points at it. A hidden part of one does not.
  const label = (id: string) => {
    const at = document.getElementById(id);
    return !at ? '' : at.checkVisibility({ visibilityProperty: true }) && !at.closest('[aria-hidden="true"]') ? said(at) : at.textContent ?? '';
  };
  return [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="treeitem"]')]
    .filter((at) => at.checkVisibility() && !at.closest('[aria-hidden="true"], [inert], .sb-wrapper'))
    .filter((at) => {
      const by = (at.getAttribute('aria-labelledby') ?? '').split(/\s+/).map(label).join('');
      const labels = [...((at as HTMLInputElement).labels ?? [])].map(said).join('');
      // A `<title>` is never drawn, and is a name all the same where its picture is.
      const drawn = [...at.querySelectorAll('svg title')].filter((inside) => !inside.closest('[aria-hidden="true"]') && inside.closest('svg')!.checkVisibility({ visibilityProperty: true })).map((inside) => inside.textContent ?? '').join('');
      const value = at.matches('input[type="submit"], input[type="button"], input[type="reset"]') ? (at as HTMLInputElement).value : '';
      const text = at.matches('input, select, textarea') ? '' : said(at);
      return !`${at.getAttribute('aria-label') ?? ''}${by}${labels}${drawn}${value}${text}${at.title}${at.getAttribute('placeholder') ?? ''}`.trim();
    })
    .map((at) => at.outerHTML.slice(0, 160));
});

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

/** What opens or closes takes the time its own styles say. Longer, and it is see-through or in the way. */
export const transitionsFinish = always(() => late.current.length === 0);

const untrue = extract(({ document, window }) => {
  const kept = window as unknown as { untrue?: Map<Element, number> };
  const since = (kept.untrue ??= new Map());
  const now = clock(window);
  const wrong = [...document.querySelectorAll('[aria-expanded][aria-controls]')].flatMap((at) => {
    const opens = document.getElementById(at.getAttribute('aria-controls')!);
    // One that is in something closed says nothing to anyone.
    if (!opens || !isDrawn(at) || at.closest('[aria-hidden="true"], [inert]')) return [];
    const open = at.getAttribute('aria-expanded') === 'true';
    const there = !opens.hasAttribute('hidden') && opens.checkVisibility({ visibilityProperty: true });
    // A sidebar that is closed may leave a rail, so only a popup has to be gone.
    // One that is on its way out has been closed.
    if (open === there || (!open && (!opens.matches(POPUP) || opens.closest('[data-ending-style]')))) return [];
    return [{ at, what: `${at.outerHTML.slice(0, 160)} and what it opens is ${there ? 'there' : 'hidden'}` }];
  });
  for (const at of since.keys()) if (!wrong.some((one) => one.at === at)) since.delete(at);
  return wrong.filter(({ at }) => {
    if (!since.has(at)) since.set(at, now);
    return now - since.get(at)! > PROMPT;
  }).map(({ what }) => what);
});

/** A control that says it is open or closed is right. */
export const expandedIsTrue = always(() => untrue.current.length === 0);

/** Focus is never left on something a screen reader has been told is not there. */
export const focusIsNotBuried = always(() => buried.current === null || buried.current.for <= PROMPT);
