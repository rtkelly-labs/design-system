import { extract } from '@antithesishq/bombadil/browser';

/** How long what a component does not decide has to arrive, in milliseconds: data, a route, a measured size. */
export const SETTLE = 1000;

/**
 * How long a component has for what is its own to decide: a few frames to draw it. A transition adds the time
 * its own styles say, and nothing else does.
 */
export const PROMPT = 100;

/**
 * Time as the page had it to spend. A frame counts for no more than two, so a machine that stops for a moment
 * does not make a component late.
 */
export function clock(window: Window): number {
  const kept = window as unknown as { spent?: { time: number; last: number } };
  if (!kept.spent) {
    const spent = { time: 0, last: window.performance.now() };
    kept.spent = spent;
    const frame = () => {
      const now = window.performance.now();
      spent.time += Math.min(now - spent.last, 34);
      spent.last = now;
      window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
  }
  return kept.spent.time;
}

/** What is on its way in or out, and drawn. A closed panel that is kept on the page has the mark and is not. */
const CHANGING = '[data-starting-style], [data-ending-style]';
export const isDrawn = (at: Element) => at.closest('[hidden]') === null && at.checkVisibility();
const inTransition = (document: Document) => [...document.querySelectorAll(CHANGING)].some(isDrawn);

/**
 * What its styles say an exit takes, and those of what leaves inside it: a dialog's frame has no transition and
 * waits for the dialog. An entrance has its mark for one frame, and its transition after.
 */
const declared = (at: Element): number => {
  if (!at.hasAttribute('data-ending-style')) return 0;
  const longest = (times: string, delays: string) => {
    const ms = (list: string) => list.split(',').map((one) => parseFloat(one) * (one.trim().endsWith('ms') ? 1 : 1000) || 0);
    const wait = ms(delays);
    return Math.max(...ms(times).map((time, index) => time + wait[index % wait.length]!));
  };
  return Math.max(...[at, ...at.querySelectorAll('[data-ending-style]')].map((leaving) => {
    const style = getComputedStyle(leaving);
    return Math.max(longest(style.transitionDuration, style.transitionDelay), longest(style.animationDuration, style.animationDelay));
  }));
};

interface Changes {
  since: Map<Element, { mark: string; at: number; allowed: number }>;
  late: { what: string; took: number; allowed: number }[];
}

/** What took longer to come or go than it says it does. It is watched as it happens, not when the walk looks. */
export const late = extract(({ document, window }) => {
  const kept = window as unknown as { changes?: Changes };
  const now = clock(window);
  if (!kept.changes) {
    const changes: Changes = { since: new Map(), late: [] };
    kept.changes = changes;
    const look = () => {
      const time = clock(window);
      for (const [at, { mark, at: since, allowed }] of changes.since) {
        if (at.isConnected && at.hasAttribute(mark) && isDrawn(at)) continue;
        changes.since.delete(at);
        if (time - since > allowed) changes.late.push({ what: at.outerHTML.slice(0, 160), took: Math.round(time - since), allowed });
      }
      for (const at of document.querySelectorAll(CHANGING)) {
        const mark = at.hasAttribute('data-ending-style') ? 'data-ending-style' : 'data-starting-style';
        if (isDrawn(at) && !changes.since.has(at)) changes.since.set(at, { mark, at: time, allowed: declared(at) + PROMPT });
      }
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-starting-style', 'data-ending-style', 'hidden'] });
    look();
  }
  const waiting = [...kept.changes.since].filter(([at, { at: since, allowed }]) => at.isConnected && isDrawn(at) && now - since > allowed);
  return [...kept.changes.late, ...waiting.map(([at, { at: since, allowed }]) => ({ what: at.outerHTML.slice(0, 160), took: Math.round(now - since), allowed }))].slice(0, 4);
});

export const POPUP = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]';

interface Explored {
  had: string | null;
  popup: Element | null;
  fromPage: boolean;
  at: number | null;
  seen: number;
  sent: number;
  clicked: number;
}

/**
 * Focus that went to the page without being sent there. A click on the page sends it, and so does Tab
 * past the last stop, both at once. A click outside a popup sends it when the popup has closed, and a
 * click on a control inside one does not: what closes a popup gives focus back. Where nothing had it before,
 * there is nothing to give it back to. The walk
 * clicks and tabs all the time, so a longer excuse than that would excuse everything.
 *
 * It also keeps the walk in the story. A link that leaves it would put the rest of the run on a page
 * that is not there, or in Storybook itself, so links and forms do everything but navigate.
 */
export const lost = extract(({ document, window }) => {
  const kept = window as unknown as { explored?: Explored };
  if (!kept.explored) {
    const started: Explored = { had: null, popup: null, fromPage: true, at: null, seen: -Infinity, sent: -Infinity, clicked: -Infinity };
    kept.explored = started;
    const sent = () => { started.sent = window.performance.now(); };
    window.addEventListener('pointerdown', (event) => {
      const at = event.composedPath()[0] as Element | undefined;
      if (at?.closest?.(POPUP) && at.closest('button, a[href], input, select, textarea, [tabindex]')) return;
      sent();
      started.clicked = started.sent;
    }, true);
    // From inside what is leaving, Tab is no excuse: that has still to give focus back.
    window.addEventListener('keydown', (event) => { if (event.key === 'Tab' && !document.activeElement?.closest('[data-ending-style]')) sent(); }, true);
    // As it happens: a button that opens a popup has focus too briefly to be seen from outside.
    window.addEventListener('focusin', (event) => {
      const popup = (event.target as Element).closest?.(POPUP);
      const from = event.relatedTarget as Element | null;
      // From the one beside it, or one that is leaving, what was true of that one is true of this.
      const beside = from?.closest(POPUP) && (popup?.parentElement?.contains(from) || from.closest('[data-ending-style]'));
      // Base UI's guards stand outside the popup, and Tab goes round by way of them.
      if (popup && !popup.contains(from) && !beside && !from?.matches('[data-base-ui-focus-guard]')) started.fromPage = from === null;
    });
    window.addEventListener('submit', (event) => event.preventDefault());
    window.addEventListener('click', (event) => {
      const link = (event.composedPath()[0] as Element | undefined)?.closest?.('a[href]');
      if (!link) return;
      // A link within the page sends focus to where it leads, which may be somewhere that cannot hold it.
      if (!link.getAttribute('href')!.startsWith('#')) event.preventDefault();
      else if (!event.defaultPrevented) sent();
    });
  }
  const now = window.performance.now();
  const { explored } = kept;
  const spent = clock(window);
  const at = document.activeElement;
  if (at && at !== document.body) {
    explored.had = `${at.tagName.toLowerCase()} ${(at.getAttribute('aria-label') ?? at.textContent ?? '').trim().slice(0, 60)}`.trim();
    const popup = at.closest(POPUP);
    // The click that opened it is not one that closed it.
    if (popup && !explored.popup) explored.clicked = -Infinity;
    explored.popup = popup;
    explored.at = null;
    explored.seen = now;
  } else if (explored.had !== null && inTransition(document)) {
    // What is closing gives focus back by the time it has gone. The walk waits for it, and then it is judged.
    explored.at = null;
    return { from: explored.had, for: 0 };
  } else if (explored.had !== null && explored.at === null) {
    // Since it was last seen, and not only just now: a page that is busy is looked at late.
    const closed = explored.popup !== null && !(explored.popup.isConnected && isDrawn(explored.popup));
    if (explored.sent >= explored.seen || now - explored.sent < 150 || (closed && (explored.fromPage || now - explored.clicked < 1000))) explored.had = null;
    else explored.at = spent;
  }
  return explored.at === null ? null : { from: explored.had, for: Math.round(spent - explored.at) };
});

/** The page has only now drawn the story, and what opens or takes focus as it does was not taken from anyone. */
export const arriving = extract(({ document, window }) => {
  const kept = window as unknown as { arrived?: number };
  if (document.querySelector('#storybook-root')?.childElementCount) kept.arrived ??= window.performance.now();
  return kept.arrived === undefined || window.performance.now() - kept.arrived < SETTLE;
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
  // A dialog that is open from the start takes focus as it loads, and a Tab may come first.
  if (inTransition(document) || arriving.current) kept.buriedAt = null;
  kept.buriedAt ??= clock(window);
  return { on: at.outerHTML.slice(0, 160), for: Math.round(clock(window) - kept.buriedAt) };
});

/** A popup is opening or closing, or did so this moment. What is pressed meanwhile goes to one that is leaving. */
export const moving = extract(({ document, window }) => {
  const kept = window as unknown as { popups?: { count: number; at: number } };
  const now = window.performance.now();
  const count = document.querySelectorAll(POPUP).length;
  kept.popups ??= { count, at: -Infinity };
  // Not every `[data-closed]`: an accordion's panels stay on the page for as long as they are closed.
  const leaving = [...document.querySelectorAll(`[data-closed]:is(${POPUP}, [data-side])`)].some((at) => at.checkVisibility());
  if (kept.popups.count !== count || leaving || inTransition(document)) kept.popups = { count, at: now };
  return now - kept.popups.at < 300;
});

/** While focus is out of place the walk keeps still, or its next Tab would put right what the component did not. */
export const keepStill = () => [lost.current, buried.current].some((at) => at !== null && at.for <= 3 * PROMPT);
