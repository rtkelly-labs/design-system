import { extract } from '@antithesishq/bombadil/browser';

/** How long a popup, a route or a list has to finish what it started, in milliseconds. */
export const SETTLE = 1000;

export const POPUP = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]';

/**
 * Focus that went to the page without being sent there. A click on the page sends it, and so does Tab
 * past the last stop, both at once. A click outside a popup sends it when the popup has closed, and a
 * click on a control inside one does not: what closes a popup gives focus back. The walk
 * clicks and tabs all the time, so a longer excuse than that would excuse everything.
 *
 * It also keeps the walk in the story. A link that leaves it would put the rest of the run on a page
 * that is not there, or in Storybook itself, so links and forms do everything but navigate.
 */
export const lost = extract(({ document, window }) => {
  const kept = window as unknown as { explored?: { had: string | null; inPopup: boolean; at: number | null; seen: number; sent: number; clicked: number } };
  if (!kept.explored) {
    const started = { had: null, inPopup: false, at: null, seen: -Infinity, sent: -Infinity, clicked: -Infinity };
    kept.explored = started;
    const sent = () => { started.sent = window.performance.now(); };
    window.addEventListener('pointerdown', (event) => {
      const at = event.composedPath()[0] as Element | undefined;
      if (at?.closest?.(POPUP) && at.closest('button, a[href], input, select, textarea, [tabindex]')) return;
      sent();
      started.clicked = started.sent;
    }, true);
    window.addEventListener('keydown', (event) => { if (event.key === 'Tab') sent(); }, true);
    window.addEventListener('submit', (event) => event.preventDefault());
    window.addEventListener('click', (event) => {
      const link = (event.composedPath()[0] as Element | undefined)?.closest?.('a[href]');
      if (!link) return;
      // A link within the page sends focus to where it leads, which may be somewhere that cannot hold it.
      if (link.getAttribute('href')!.startsWith('#')) sent();
      else event.preventDefault();
    });
  }
  const now = window.performance.now();
  const { explored } = kept;
  const at = document.activeElement;
  if (at && at !== document.body) {
    explored.had = `${at.tagName.toLowerCase()} ${(at.getAttribute('aria-label') ?? at.textContent ?? '').trim().slice(0, 60)}`.trim();
    const inPopup = at.closest(POPUP) !== null;
    // The click that opened it is not one that closed it.
    if (inPopup && !explored.inPopup) explored.clicked = -Infinity;
    explored.inPopup = inPopup;
    explored.at = null;
    explored.seen = now;
  } else if (explored.had !== null && explored.at === null) {
    // Since it was last seen, and not only just now: a page that is busy is looked at late.
    if (explored.sent >= explored.seen || now - explored.sent < 150 || (explored.inPopup && now - explored.clicked < 1000)) explored.had = null;
    else explored.at = now;
  }
  return explored.at === null ? null : { from: explored.had, for: Math.round(now - explored.at) };
});

/** Focus that is on something a screen reader has been told is not there, and for how long. */
export const buried = extract(({ document, window }) => {
  const kept = window as unknown as { buriedAt?: number | null };
  const at = document.activeElement;
  // Base UI guards the edges of a popup with hidden stops that send focus on at once.
  const hidden = at !== null && at !== document.body && !at.matches('[data-base-ui-focus-guard]') && at.closest('[aria-hidden="true"], [inert]') !== null;
  if (!hidden) {
    kept.buriedAt = null;
    return null;
  }
  kept.buriedAt ??= window.performance.now();
  return { on: at.outerHTML.slice(0, 160), for: Math.round(window.performance.now() - kept.buriedAt) };
});

/** A popup is opening or closing, or did so this moment. What is pressed meanwhile goes to one that is leaving. */
export const moving = extract(({ document, window }) => {
  const kept = window as unknown as { popups?: { count: number; at: number } };
  const now = window.performance.now();
  const count = document.querySelectorAll(POPUP).length;
  kept.popups ??= { count, at: -Infinity };
  // Not every `[data-closed]`: an accordion's panels stay on the page for as long as they are closed.
  const leaving = [...document.querySelectorAll(`[data-closed]:is(${POPUP}, [data-side])`)].some((at) => at.checkVisibility());
  if (kept.popups.count !== count || leaving || document.querySelector('[data-starting-style], [data-ending-style]')) kept.popups = { count, at: now };
  return now - kept.popups.at < 300;
});

/** While focus is out of place the walk keeps still, or its next Tab would put right what the component did not. */
export const keepStill = () => [lost.current, buried.current].some((at) => at !== null && at.for <= SETTLE + 200);
