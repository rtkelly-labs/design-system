'use client';

import { useSyncExternalStore } from 'react';
import { aboutWidth, NOTE, type TextWidth } from '../lib/chartText';

let measured: TextWidth | undefined;
const watching = new Set<() => void>();

function measure(): TextWidth {
  // Without the fonts API, as in jsdom, there is no knowing which font would be measured.
  const pen = 'fonts' in document ? document.createElement('canvas').getContext('2d') : null;
  if (!pen) return aboutWidth;
  const page = getComputedStyle(document.documentElement);
  const face = page.getPropertyValue('--ds-font-body') || 'sans-serif';
  // Added between words, in rem.
  const between = (parseFloat(page.getPropertyValue('--ds-word-text')) || 0) * 16;
  const known = new Map<string, number>();
  return (text, strong = false) => {
    // A chart's figures are all one width, which a canvas cannot be asked for, so each is as wide as a 0.
    const drawn = text.replace(/\d/g, '0');
    const key = `${strong ? 'b' : 'n'}${drawn}`;
    let width = known.get(key);
    if (width === undefined) {
      pen.font = `${strong ? 700 : 400} ${NOTE}px ${face}`;
      width = pen.measureText(drawn).width + (drawn.split(' ').length - 1) * between;
      if (known.size > 2000) known.clear();
      known.set(key, width);
    }
    return width;
  };
}

/** A font that arrives late changes every width. */
function onFonts() {
  measured = undefined;
  for (const changed of watching) changed();
}

function subscribe(changed: () => void) {
  const fonts = (document as Partial<Document>).fonts;
  if (watching.size === 0) fonts?.addEventListener('loadingdone', onFonts);
  watching.add(changed);
  return () => {
    watching.delete(changed);
    if (watching.size > 0) return;
    fonts?.removeEventListener('loadingdone', onFonts);
    measured = undefined;
  };
}

/**
 * How wide a chart's label is, in the font it is drawn in. A server and the first draw in a browser use an estimate, so
 * both draw the same chart, and the measured one follows before it is painted. It is measured again when a font loads.
 */
export const useTextWidth = (): TextWidth => useSyncExternalStore(subscribe, () => (measured ??= measure()), () => aboutWidth);
