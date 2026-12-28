'use client';

import { useEffect, useEffectEvent } from 'react';
import { THEME_ATTRIBUTE, WEIGHT_ATTRIBUTE, isThemeLevel, useTheme } from '@rtkelly-labs/design-system';
import { joinDesktop } from './bridge';
import type { Desktop } from './bridge';
import { listenForCopies } from './copies';
import { listenForLinks } from './links';
import { listenForToasts } from './toasts';
import { linkTo } from './useLinkedItem';

/** The desktop this page is in a window of, and there is only ever one. */
let desktop: Desktop | null = null;
/** What this page would do with files, for as long as it would. */
let taker: { into: string; take: (files: File[]) => void } | null = null;

/**
 * Makes a sample an app of the desktop when it is in a window of one: it keeps
 * the desktop's theme and weight, opens what it is asked to, and passes on its
 * toasts and its links to other apps. The samples themselves know none of this.
 *
 * Only for a desktop on this site. In a blind trial's panes a sample keeps what its address pins.
 */
export function useDesktop(): void {
  const { setLevel } = useTheme();
  useEffect(() => {
    let apps: readonly string[] = [];
    const joined = joinDesktop([location.origin], (message) => {
      const root = document.documentElement;
      switch (message.type) {
        case 'apps':
          apps = message.hrefs;
          break;
        case 'item':
          linkTo(message.item);
          break;
        case 'files':
          taker?.take(message.files);
          break;
        case 'look':
          root.setAttribute(WEIGHT_ATTRIBUTE, message.weight);
          if (!isThemeLevel(message.theme)) break;
          // The attribute as well: `ThemeProvider` starts from it, and starts after this.
          root.setAttribute(THEME_ATTRIBUTE, message.theme);
          setLevel(message.theme);
      }
    });
    if (!joined) return;
    desktop = joined;
    if (taker) joined.tell({ type: 'takes', into: taker.into });
    const stops = [
      joined.leave,
      listenForToasts(document, (said) => joined.tell({ type: 'notify', ...said })),
      listenForLinks(document, () => apps, (href) => joined.tell({ type: 'open', href })),
      listenForCopies(document, (text) => joined.tell({ type: 'copied', text })),
      listenForFiles(document, (files) => joined.tell({ type: 'files', files })),
    ];
    return () => {
      desktop = null;
      stops.forEach((stop) => stop());
    };
  }, [setLevel]);
}

/** Calls back with files dropped where nothing on the page takes them, which a browser would open in place of the page. */
function listenForFiles(page: Document, onFiles: (files: File[]) => void): () => void {
  const spare = (event: DragEvent) => !event.defaultPrevented && event.dataTransfer?.types.includes('Files');
  const onDragOver = (event: DragEvent) => {
    if (spare(event)) event.preventDefault();
  };
  const onDrop = (event: DragEvent) => {
    if (!spare(event)) return;
    event.preventDefault();
    onFiles([...event.dataTransfer!.files]);
  };
  page.addEventListener('dragover', onDragOver);
  page.addEventListener('drop', onDrop);
  return () => {
    page.removeEventListener('dragover', onDragOver);
    page.removeEventListener('drop', onDrop);
  };
}

/** Lets the desktop send files here for as long as there is somewhere `into` which they would go. */
export function useTakesFiles(into: string | null, onFiles: (files: File[]) => void): void {
  const give = useEffectEvent(onFiles);
  useEffect(() => {
    if (!into) return;
    taker = { into, take: (files) => give(files) };
    desktop?.tell({ type: 'takes', into });
    return () => {
      taker = null;
      desktop?.tell({ type: 'takes', into: null });
    };
  }, [into]);
}

/** Tells the desktop that this sample is staying where it is, though it was asked for `item`. */
export function refused(item: string): void {
  desktop?.tell({ type: 'refused', item });
}

/** Tells the desktop what somebody has opened in a sample, so that it can lead back there. Nothing, in a page of its own. */
export function shown(item: string, title: string): void {
  desktop?.tell({ type: 'at', item, title: title || item });
}
