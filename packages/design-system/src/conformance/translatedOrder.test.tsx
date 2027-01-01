/**
 * A chart, code, a log and a diff stay left to right on a right-to-left page, and what they say is still a
 * translation's (ADR 0025). Left to the chart's direction, `2,490 requests` has its number at the wrong end of the
 * line and `No samples.` its full stop, so each sentence runs its own way. Checked for every component, and every
 * story's props, because an empty chart says more than a full one.
 */

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../components/LocaleProvider';
import { pseudoArabic } from './pseudoArabic';
import { Frame, subjects } from './subjects';

const ARABIC = /[\u0600-\u06ff]/;
/** A word alone is drawn the same in either direction. A number or a mark beside it is what moves. */
const MOVES = /[^\u0600-\u06ff\s]/;

/** Translated text that takes the direction of a chart, and not its own. */
function misplaced(): string[] {
  const found = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const holder = walker.currentNode.parentElement!;
    const text = holder.textContent!.trim();
    if (!ARABIC.test(walker.currentNode.textContent!) || !MOVES.test(text) || holder.closest('.sr-only, style, title')) continue;
    const pin = holder.closest('[dir], [direction]');
    if ((pin?.getAttribute('dir') ?? pin?.getAttribute('direction')) !== 'ltr') continue;
    if (holder.closest('text') && holder.closest('svg')!.getAttribute('class')?.includes('[&_text]:[unicode-bidi:plaintext]')) continue;
    found.add(`${pin!.getAttribute('data-slot') ?? pin!.tagName}: ${text}`);
  }
  return [...found];
}

describe('a translated sentence inside a chart runs its own way (ADR 0025)', async () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(await subjects())('$name', ({ Component, candidates }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const found = new Set<string>();
    for (const props of candidates) {
      try {
        render(<div dir="rtl"><LocaleProvider locale="ar" messages={pseudoArabic}><Frame><Component {...props} /></Frame></LocaleProvider></div>);
        misplaced().forEach((text) => found.add(text));
      } catch {
        // Props for another component of the same story file. `conformance.test.tsx` asks that something renders it.
      }
      cleanup();
    }
    expect([...found]).toEqual([]);
  });
});
