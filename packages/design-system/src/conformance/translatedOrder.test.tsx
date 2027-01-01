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
/** A word alone is drawn the same in either direction. A number or a mark beside it is what moves, in Arabic's own digits too. */
const MOVES = /[\p{N}\p{P}\p{S}]|[^\u0600-\u06ff\s]/u;
/** Where CSS says it instead: each paragraph in it runs its own way. */
const PLAINTEXT = '[class~="[unicode-bidi:plaintext]"]';

/** Translated text that takes the direction of a chart, and not its own. */
function misplaced(): string[] {
  const found = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const holder = walker.currentNode.parentElement!;
    const text = holder.textContent!.trim();
    if (!ARABIC.test(walker.currentNode.textContent!) || !MOVES.test(text) || holder.closest('.sr-only, style, title')) continue;
    const pin = holder.closest('[dir], [direction], bdi');
    if ((pin?.getAttribute('dir') ?? pin?.getAttribute('direction')) !== 'ltr') continue;
    if (holder.closest(PLAINTEXT)) continue;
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
    let drawn = 0;
    for (const props of candidates) {
      try {
        render(<div dir="rtl"><LocaleProvider locale="ar" messages={pseudoArabic}><Frame><Component {...props} /></Frame></LocaleProvider></div>);
      } catch {
        // Props for another component of the same story file.
        cleanup();
        continue;
      }
      drawn += 1;
      misplaced().forEach((text) => found.add(text));
      cleanup();
    }
    expect(drawn).toBeGreaterThan(0);
    expect([...found]).toEqual([]);
  });

  it.each(['2,490 طلبات', '٢٬٤٩٠ طلبات', 'لا عينات.'])('sees %s in the wrong direction', (text) => {
    render(<div dir="ltr">{text}</div>);
    expect(misplaced()).toEqual([`DIV: ${text}`]);
    cleanup();
    render(<div dir="ltr"><bdi>{text}</bdi></div>);
    expect(misplaced()).toEqual([]);
  });
});
