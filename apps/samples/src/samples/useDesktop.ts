'use client';

import { useEffect, useEffectEvent } from 'react';
import { THEME_ATTRIBUTE, WEIGHT_ATTRIBUTE, isThemeLevel, useTheme } from '@rtkelly-labs/design-system';
import { joinDesktop } from './bridge';
import type { BarItem, Desktop } from './bridge';
import { listenForCopies } from './copies';
import { aboutFolders, listenForFiles } from './files';
import { listenForKeys } from './keys';
import { listenForLinks } from './links';
import { listenForToasts } from './toasts';
import { linkTo } from './useLinkedItem';
import { useWeight } from './useWeight';

/** The desktop this page is in a window of, and there is only ever one. */
let desktop: Desktop | null = null;
/** What was opened last on this page. */
let here: { item: string; title: string } | null = null;
/** What this page would do with files, for as long as it would. */
let taker: { into: string; take: (files: File[]) => void } | null = null;
/** What this page's own bar has. */
let bar: { title: string; items: BarItem[]; pick: (id: string) => void } | null = null;
/** The look this page and the desktop last agreed on. */
let look: { theme: string; weight: string } | null = null;
const tellLook = (chosen: { theme?: string; weight?: string }) => {
  if (!look || Object.entries(chosen).every(([name, value]) => look![name as keyof typeof look] === value)) return;
  look = { ...look, ...chosen };
  desktop?.tell({ type: 'look', ...look });
};
const tellBar = () => bar && desktop?.tell({ type: 'bar', title: bar.title, items: bar.items });

/**
 * Makes a sample an app of the desktop when it is in a window of one: it keeps
 * the desktop's theme and weight, opens what it is asked to, and passes on its
 * toasts and its links to other apps. The samples themselves know none of this.
 *
 * Only for a desktop on this site. In a blind trial's panes a sample keeps what its address pins.
 */
export function useDesktop(): void {
  const { level, setLevel } = useTheme();
  const [weight] = useWeight();
  // Each by itself: a look from the desktop changes one and then the other, and neither was chosen here.
  useEffect(() => tellLook({ theme: level }), [level]);
  useEffect(() => tellLook({ weight }), [weight]);
  useEffect(() => {
    let apps: readonly string[] = [];
    let stopKeys = () => {};
    const joined = joinDesktop([location.origin], (message) => {
      const root = document.documentElement;
      switch (message.type) {
        case 'apps':
          apps = message.hrefs;
          break;
        case 'keys':
          stopKeys();
          stopKeys = listenForKeys(document, message.keys, (key) => desktop?.tell({ type: 'key', key }));
          break;
        case 'item':
          linkTo(message.item, () => desktop?.tell({ type: 'done', item: message.item }));
          break;
        case 'files':
          taker?.take(message.files);
          break;
        case 'bar':
          root.toggleAttribute('data-barred', message.drawn);
          break;
        case 'pick':
          bar?.pick(message.id);
          break;
        case 'look':
          look = { theme: message.theme, weight: message.weight };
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
    tellBar();
    const stops = [
      joined.leave,
      () => stopKeys(),
      listenForToasts(document, (said) => joined.tell({ type: 'notify', ...said })),
      listenForLinks(document, () => apps, (href) => joined.tell({ type: 'open', href })),
      listenForCopies(document, () => {
        const from = here;
        return (text) => joined.tell({ type: 'copied', text, ...from });
      }),
      listenForFiles(document, (files, folders) => {
        if (files.length > 0) joined.tell({ type: 'files', files });
        const detail = aboutFolders(folders);
        if (detail) joined.tell({ type: 'notify', title: 'Not taken', detail, intent: 'warning' });
      }),
    ];
    return () => {
      desktop = null;
      look = null;
      stops.forEach((stop) => stop());
    };
  }, [setLevel]);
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

/** On the shell of an app with a bar of its own: leaves out what the desktop draws instead, and keeps the page's tools as a row. */
export const BARRED = '[[data-barred]_&]:[&>[data-slot=app-shell-corner]]:hidden [[data-barred]_&]:[&_[data-slot=shell-page-header]]:pl-4 '
  + '[[data-barred]_&]:[&_[data-slot=shell-page-header]>h1]:sr-only';

/**
 * What the page's own bar has. On a phone the desktop draws it as the one bar
 * there, with `items` in its menu, and the page is then under `data-barred`.
 * Memoise `items`.
 */
export function useBar(title: string, items: BarItem[], onPick: (id: string) => void): void {
  const pick = useEffectEvent(onPick);
  useEffect(() => {
    bar = { title, items, pick: (id) => pick(id) };
    tellBar();
    return () => {
      bar = null;
    };
  }, [title, items]);
}

/** Tells the desktop that this sample is staying where it is, though it was asked for `item`. */
export function refused(item: string): void {
  desktop?.tell({ type: 'refused', item });
}

/** Tells the desktop what somebody has opened in a sample, so that it can lead back there. Nothing, in a page of its own. */
export function shown(item: string, title: string): void {
  here = { item, title: title || item };
  desktop?.tell({ type: 'at', ...here });
}
