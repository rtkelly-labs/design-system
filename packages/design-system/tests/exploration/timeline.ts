import { extract } from '@antithesishq/bombadil/browser';
import { POPUP } from './settled.ts';

/** How many events are kept. A popup that is opened, closed and opened again is about thirty. */
const KEPT = 60;

interface Event { at: number; what: string }

const nameOf = (at: EventTarget | null): string => {
  if (!(at instanceof Element) || at === document.body || at === document.documentElement) return 'the page';
  if (at.matches('[data-base-ui-focus-guard]')) return "a guard of the popup's edge";
  const by = at.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
  const label = (at.getAttribute('aria-label') ?? (by || at.textContent) ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
  return `${at.getAttribute('role') ?? at.tagName.toLowerCase()}${label ? ` "${label}"` : ''}`;
};

/**
 * What focus and the popups did, as it happened. The walk looks at the page between its actions, and what goes
 * wrong with focus is over by then: this is for whoever reads the finding, and no rule reads it. So it is not
 * part of what the walk takes for a new state either, or every state would be one.
 */
export const timeline = extract(({ document, window }) => {
  const kept = window as unknown as { timeline?: Event[] };
  if (!kept.timeline) {
    const events: Event[] = [];
    kept.timeline = events;
    // Since 1970, as the trace has it.
    const note = (what: string) => {
      const at = Math.round(window.performance.timeOrigin + window.performance.now());
      // What is put on the page in two steps is seen twice.
      if (events.at(-1)?.what === what && at - events.at(-1)!.at < 2) return;
      events.push({ at, what });
      if (events.length > KEPT) events.shift();
    };
    window.addEventListener('keydown', (event) => note(`${event.shiftKey && event.key !== 'Shift' ? 'Shift+' : ''}${event.key} pressed on ${nameOf(event.target)}`), true);
    window.addEventListener('pointerdown', (event) => note(`Pointer pressed on ${nameOf(event.composedPath()[0] ?? null)}`), true);
    window.addEventListener('focusin', (event) => note(`Focus on ${nameOf(event.target)}`), true);
    window.addEventListener('focusout', (event) => { if (!event.relatedTarget) note(`Focus leaves ${nameOf(event.target)} for nothing`); }, true);
    // A call that does nothing leaves no event, and is often the fault itself.
    const prototype = (window as unknown as { HTMLElement: typeof HTMLElement }).HTMLElement.prototype;
    const { focus } = prototype;
    prototype.focus = function (this: HTMLElement, ...options) {
      focus.apply(this, options);
      if (!this.isConnected) note(`focus() on ${nameOf(this)}, which is no longer on the page`);
      // Not `:focus`, which nothing matches while the window itself does not have it.
      else if (document.activeElement !== this && !this.contains(document.activeElement)) note(`focus() on ${nameOf(this)}, which does not take it`);
    };
    const popupsIn = (at: Node) => (at instanceof Element ? [...(at.matches(POPUP) ? [at] : []), ...at.querySelectorAll(POPUP)] : []);
    new MutationObserver((changes) => {
      for (const { type, target, addedNodes, removedNodes, attributeName } of changes) {
        if (type === 'attributes') {
          if ((target as Element).matches(POPUP) && (target as Element).hasAttribute(attributeName!)) note(`${nameOf(target)} ${attributeName === 'data-open' ? 'opens' : 'starts to close'}`);
          continue;
        }
        for (const popup of [...addedNodes].flatMap(popupsIn)) if (popup.isConnected) note(`${nameOf(popup)} is put on the page`);
        for (const popup of [...removedNodes].flatMap(popupsIn)) if (!popup.isConnected) note(`${nameOf(popup)} is taken off the page, with focus on ${nameOf(document.activeElement)}`);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-open', 'data-closed'] });
  }
  return kept.timeline.map(({ at, what }) => ({ at, what }));
}).setStateKeyBehavior('excluded');
