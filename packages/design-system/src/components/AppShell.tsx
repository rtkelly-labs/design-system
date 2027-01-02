'use client';

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ElementType, HTMLAttributes, KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref, RefAttributes } from 'react';
import { createPortal } from 'react-dom';
import { AppsIcon, ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, CloseIcon, IndexIcon, SlidersIcon } from '../icons';
import { accentFillClass } from '../lib/accentClasses';
import { focusFromKey } from '../lib/focusFromKey';
import { nameBreaks } from '../lib/nameBreaks';
import { cn, recipe } from '../lib/recipe';
import { shapeClass } from '../lib/shape';
import { DisplayPanel, a11yChanged, describeA11y } from './A11ySettings';
import { useOptionalA11y } from './A11yProvider';
import type { A11yContextValue } from './A11yProvider';
import { MEDIA_DEFINITIONS } from '../theme/media';
import { TYPE_SET_ATTRIBUTE } from '../theme/type';
import type { TypeSet } from '../theme/type';
import { SiteLink } from './LinkProvider';
import { Menu, MenuRadioGroup, MenuRadioItem } from './Menu';
import { Popover } from './Popover';
import { PortalTypeSetContext } from './portalTheme';
import type { SegmentedControlChoice } from './SegmentedControl';
import { useMessages } from './LocaleProvider';
import { appShell as appShellMessages } from '../messages/en/shell';
import type { Labels, MessagesOf } from '../messages/messages';
import { inlineKey } from '../lib/direction';

/** A choice about the application itself, for the menu's footer. It takes effect at once, and the application keeps it. */
export interface AppShellSetting {
  /** What is being chosen: "Theme". */
  label: string;
  /** What it can be set to, in order. Two to five, a word each. */
  choices: readonly SegmentedControlChoice[];
  /** The current choice. */
  value: string;
  /** Called with the new choice. */
  onValueChange: (value: string) => void;
}

/** Something that is so about the application, for the menu's footer. */
export interface AppShellFact {
  /** What it is about: "Version". */
  label: string;
  /** The fact, short: "0.21.0". */
  value: string;
  /** Set when it needs acting on. It is then coloured, and in view before anything is opened. */
  intent?: 'info' | 'success' | 'warning' | 'danger';
  /** More about it, for whoever opens it. */
  detail?: ReactNode;
}

/**
 * What the index can show with a destination: its `icon` before the label, its
 * `description` under it, its status (`note`) at the end of the line.
 */
export type AppShellDetail = 'icon' | 'description' | 'status';

/**
 * One destination in an `AppShell`'s index. It says what is true of the
 * destination; which of that is shown, and how, is the shell's, so every entry
 * is presented the same way.
 */
export interface AppShellPage {
  /** Unique across every group. Matched against `activeId`. */
  id: string;
  /** What the entry reads as, and what a search matches first. */
  label: string;
  /** Where it goes. Rendered through the `LinkProvider`, so a client-side router takes over as it does elsewhere. */
  href: string;
  /** What is waiting there, in a few words: a count, "1 failed". Leave it out when there is nothing to say. */
  note?: string | number;
  /** What the note means, when it needs acting on. It becomes a filled chip; leave it out and the note is plain text. */
  noteIntent?: 'info' | 'success' | 'warning' | 'danger';
  /** What it is for, in a few words. Found by search whether or not it is shown. */
  description?: string;
  /** Any component taking a `className`, such as one of this package's icons. Decorative: the label names the entry. */
  icon?: ElementType<{ className?: string }>;
  /** Words that also find it: what it used to be called, what else people call it. */
  keywords?: string;
  /**
   * What is so there now, for its tile in a launcher. It decides the tile's
   * size, so a tile is bigger only when it has something to say: a `figure`
   * makes it large, `text` alone makes it wide. The list does not show it.
   */
  live?: AppShellLive;
  /**
   * What it looks like, drawn beside the list while the entry is pointed at or
   * has focus. Pass several, each named, and they can be stepped through. On a
   * phone or a touch screen the list is tiles, each with its first one on it, so
   * they are all drawn at once: keep them light. It is looked at and not used:
   * nothing in it takes the pointer or focus. It is drawn only while it shows,
   * so a `lazy` component is fetched when it is wanted.
   */
  preview?: ReactElement | readonly AppShellPreview[];
}

/** What a launcher's tile says about its page, beside the name. */
export interface AppShellLive {
  /** The one figure to read from across the room: "2 open", "98%". */
  figure?: string | number;
  /** A few words more, or a line for each of the latest things. */
  text?: string | readonly string[];
}

/** What the one coloured tile of a launcher means. */
export type AppShellHighlight = 'urgent' | 'current';

/** One of the ways a destination can look. */
export interface AppShellPreview {
  /** What this one shows: "Primary", "Empty". */
  label: string;
  /** The picture itself. It is scaled down to fit. */
  content: ReactNode;
}

/** Some of a big section's pages, under a name. */
export interface AppShellPart {
  /** Its name, and a word its pages are found by. Unique within the section. */
  label: string;
  /** The destinations, in order. */
  items: readonly AppShellItem[];
}

/**
 * A destination with something inside it. Choosing it steps in: the index gives
 * way to a landing page of its own, holding its pages and its `overview`. A page
 * in it can be a section too, and is stepped into the same way.
 */
export interface AppShellSection extends Omit<AppShellPage, 'href'> {
  /** Its own page, if it has one. The landing page's title links to it. */
  href?: string;
  /** What is in it, in one list. A note in here that needs acting on shows on the section until it has a note of its own. */
  items?: readonly AppShellItem[];
  /**
   * What is in it, in named parts. For a section too long to read as one list:
   * the parts are listed, with the pages of one beside them. Any `items` come first.
   */
  groups?: readonly AppShellPart[];
  /**
   * Anything else its landing page should show, under its pages: figures, what
   * is running, what was opened last. The title, the way back and the pages
   * are drawn by the shell, so every landing page has the same frame.
   *
   * As a function it is given the group's accent, so a chart or a bar can wear
   * the colour of the section it is in.
   */
  overview?: ReactNode | ((accent: AppShellAccent) => ReactNode);
}

/** An entry in an `AppShell`'s index: a page, or a section to step into. */
export type AppShellItem = AppShellPage | AppShellSection;

/** The colour of a group of destinations. Emphasis, not meaning: a status is an intent. */
export type AppShellAccent = 'primary' | 'secondary' | 'tertiary';

/** A named group of destinations. */
export interface AppShellGroup {
  /** The group's heading, and a word its entries are found by. Unique within the index. */
  label: string;
  /** The destinations, in order. */
  items: readonly AppShellItem[];
  /**
   * The group's colour, and the colour the corner takes on its pages. Unset,
   * groups take the three accents in turn, so set it where a group must keep
   * its colour however the list is reordered.
   */
  accent?: AppShellAccent;
  /**
   * Leave the group out until a search matches it. For a set too long to list
   * unasked — every repository, every customer.
   */
  searchOnly?: boolean;
}

/** Something a page can do, listed in its `ShellPanel` beside the places it links to. */
export interface ShellPanelAction extends Omit<AppShellPage, 'href'> {
  /** Called once the index has closed and the page can take focus again. */
  onSelect: () => void;
}

/** An entry in a `ShellPanel`: a page, a section to step into, or something to do. */
export type ShellPanelItem = AppShellItem | ShellPanelAction;

const isAction = (item: ShellPanelItem): item is ShellPanelAction => 'onSelect' in item;

function isSection(item: ShellPanelItem): item is AppShellSection {
  return ('items' in item && item.items !== undefined) || ('groups' in item && item.groups !== undefined) || ('overview' in item && item.overview != null);
}

const partsOf = (item: ShellPanelItem): readonly AppShellPart[] => ('groups' in item && item.groups) || [];

/** An entry inside a section, and the names it is under there: "eu-west", "Checkout". */
interface Inner {
  item: AppShellItem;
  via: readonly string[];
}

// Everything inside, however deep.
function innerOf(item: ShellPanelItem, via: readonly string[] = []): Inner[] {
  const within = (items: readonly AppShellItem[], under: readonly string[]) => (
    items.flatMap((one) => [{ item: one, via: under }, ...innerOf(one, [...under, one.label])])
  );
  return [
    ...within(('items' in item && item.items) || [], via),
    ...partsOf(item).flatMap((part) => within(part.items, [...via, part.label])),
  ];
}

const isUrgent = (item: ShellPanelItem) => item.noteIntent === 'danger' || item.noteIntent === 'warning';

/** The most pressing of some entries, danger first. */
const mostUrgent = (items: readonly ShellPanelItem[]) => items.find((item) => item.noteIntent === 'danger') ?? items.find(isUrgent);

/** An entry with the note it shows. What needs acting on inside a section shows on the section, or stepping past it would hide it. */
function told<Item extends ShellPanelItem>(item: Item): Item {
  if (!isSection(item) || item.note !== undefined) return item;
  const urgent = mostUrgent(innerOf(item).map((one) => one.item));
  return urgent ? { ...item, note: urgent.note, noteIntent: urgent.noteIntent } : item;
}

const has = (item: ShellPanelItem, id?: string) => id !== undefined && (item.id === id || innerOf(item).some((one) => one.item.id === id));

/** The sections to step through to be where `id` is listed. A section that is the current page is stepped into. */
function trailTo(items: readonly ShellPanelItem[], id?: string): readonly string[] {
  const next = items.find((item) => isSection(item) && has(item, id));
  if (!next) return [];
  return [next.id, ...trailTo([...(('items' in next && next.items) || []), ...partsOf(next).flatMap((part) => part.items)], id)];
}

/** A tile is as big as what it has to say. */
const sizeOf = ({ live }: ShellPanelItem) => (live?.figure !== undefined ? 'large' : live?.text !== undefined ? 'wide' : 'small');
const SPAN = { small: 'min-w-0', wide: 'col-span-2 min-w-0', large: 'col-span-2 row-span-2 min-w-0' } as const;

const isList = (preview: AppShellPage['preview']): preview is readonly AppShellPreview[] => Array.isArray(preview);

function previewsOf(item?: ShellPanelItem): readonly AppShellPreview[] {
  if (!item?.preview) return [];
  return isList(item.preview) ? item.preview : [{ label: item.label, content: item.preview }];
}

// A word finds an entry by any part of its label, or by the start of a word in
// its group, its description or its keywords. Starts only, there: "est" should
// find Estate and not every entry whose keywords mention "requests".
function finds(word: string, item: ShellPanelItem, group = ''): boolean {
  if (item.label.toLowerCase().includes(word)) return true;
  const starts = `${group} ${item.description ?? ''} ${item.keywords ?? ''}`.toLowerCase().split(/[\s/]+/);
  return starts.some((start) => start.startsWith(word));
}

// A page inside a section may be asked for by the names it is under as well,
// "machine presses queue", but those alone find the section and
// not everything in it.
function findsInside(words: readonly string[], { item, via }: Inner, section: ShellPanelItem, group: string): boolean {
  const above = [group, ...via].join(' ');
  return words.some((word) => finds(word, item)) && words.every((word) => finds(word, item) || finds(word, section, above));
}

const NO_ITEMS: readonly ShellPanelItem[] = [];

const ACCENTS: readonly AppShellAccent[] = ['primary', 'secondary', 'tertiary'];

// Where the index shows the parts of a section or the pages of one, and not both. It is Tailwind's `max-sm`.
const isNarrow = () => typeof window.matchMedia === 'function' && window.matchMedia('(width < 40rem)').matches;

// Where there is no panel for a preview, and each is on its entry's tile: the opposite of `md:[@media(hover:hover)]`, which hides it in the styles.
const NO_PREVIEW = '(width < 48rem), (hover: none)';
const previewQuery = () => (typeof window.matchMedia === 'function' ? window.matchMedia(NO_PREVIEW) : undefined);
const onPreviewRoom = (onChange: () => void) => {
  const query = previewQuery();
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
};

/**
 * The tile an arrow key leads to from another. Left and right follow the order;
 * up and down go to the nearest in the next row, whichever group it is in.
 * `null` is off the top, to the search field, and `undefined` is another key.
 */
function beside(list: readonly HTMLElement[], index: number, key: string): HTMLElement | null | undefined {
  if (key === 'ArrowRight') return list[Math.min(index + 1, list.length - 1)];
  if (key === 'ArrowLeft') return list[Math.max(index - 1, 0)];
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return undefined;
  const down = key === 'ArrowDown';
  const from = list[index]!.getBoundingClientRect();
  // Past its edge and not only below its top: beside a large tile there are two rows of small ones.
  const beyond = list.map((one) => ({ one, at: one.getBoundingClientRect() }))
    .filter(({ at }) => (down ? at.top >= from.bottom - 1 : at.bottom <= from.top + 1));
  if (beyond.length === 0) return down ? list[index] : null;
  const row = down ? Math.min(...beyond.map(({ at }) => at.top)) : Math.max(...beyond.map(({ at }) => at.bottom));
  const near = beyond.filter(({ at }) => Math.abs((down ? at.top : at.bottom) - row) <= 1);
  return near.reduce((best, now) => (Math.abs(now.at.left - from.left) < Math.abs(best.at.left - from.left) ? now : best)).one;
}

const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

// The index's width, and so how far the page moves. Percentages of the shell,
// not the viewport, so an embedded shell measures itself. The page keeps at
// least 72px on screen: something to come back to, and to press.
const shell = recipe({
  slots: {
    root: 'group/shell relative [--shell-aside:min(100%-4.5rem,44rem)] h-dvh w-full overflow-clip bg-surface-sunken font-sans text-content-primary',
    /*
     * One cell, the height of a bar, in the very corner. It is the same with
     * and without a bar, so nothing about it changes from page to page but the
     * colour. Its lines are the page's own; its mark takes the colour when it is reached for.
     * Over the open index it is only its mark: the row's line runs under it.
     */
    corner:
      'group/corner absolute top-0 start-0 z-top flex size-14 cursor-pointer items-center justify-center border-0 border-e border-b strong:border-e-2 strong:border-b-2 '
      + 'border-edge-default strong:border-edge-strong bg-surface-base text-content-primary not-aria-expanded:hover:bg-surface-sunken '
      + 'aria-expanded:border-transparent aria-expanded:bg-transparent hover:outline-current! aria-expanded:outline-current! [--ds-focus-offset:-6px]',
    // The first line of the mark is the group you are in, in its colour.
    mark: '',
    index: 'absolute inset-y-0 start-0 flex w-(--shell-aside) flex-col',
    // Its line meets the page's. While you type it is in the group's colour, which is the field's focus ring.
    searchRow: 'flex h-14 shrink-0 border-b strong:border-b-2 border-edge-default strong:border-edge-strong pe-6 ps-14',
    // The outline is there and clear, for a forced palette, which draws it and drops the line's colour.
    search:
      'h-full w-full border-0 bg-transparent px-2 type-body text-content-primary '
      + 'placeholder:text-content-muted focus-visible:-outline-offset-2! focus-visible:outline-transparent!',
    // Both scrollers keep a focused entry clear of the line that says there is more.
    nav: 'grid min-h-0 flex-1 scroll-pb-14 content-start gap-x-4 overflow-y-auto py-6 pe-6 ps-13',
    groups: 'grid min-w-0 grid-cols-1 content-start gap-x-4 gap-y-8 sm:grid-cols-2',
    // The landing page of a section, in the index's place.
    landing:
      'flex min-h-0 flex-1 scroll-pb-14 flex-col overflow-y-auto py-6 pe-6 ps-13 transition-transform '
      + 'duration-(--ds-duration-considered) ease-brutalist starting:translate-x-12 rtl:starting:-translate-x-12 motion-reduce:transition-none',
    // The way back is quiet. Where you are is the loud part, over the group's colour.
    out:
      'flex min-h-11 shrink-0 cursor-pointer items-center gap-2 self-start border-0 bg-transparent px-3 type-body '
      + 'text-content-secondary underline-offset-4 hover:text-content-primary hover:underline',
    landingTitle:
      'mx-3 mt-2 mb-2 flex border-b border-edge-default type-heading-3 text-content-primary',
    landingLink: 'flex large-targets:min-h-11 min-w-0 flex-1 items-center justify-between gap-3 text-content-primary no-underline',
    // One column with a rule to a row, so a note at the far end stays with its page.
    landingList: 'm-0 list-none p-0 [&>li]:mx-3 [&>li]:border-b [&>li]:border-edge-subtle [&_a]:-mx-3 [&_a]:w-auto',
    /*
     * What is listed, and beside it what an entry looks like. The preview is for
     * a pointer that can rest on an entry, with the room to be seen.
     */
    beside: 'grid content-start gap-x-4',
    parts: 'grid content-start gap-x-4 sm:grid-cols-[11rem_minmax(0,1fr)]',
    part:
      'flex min-h-9 w-full cursor-pointer items-baseline large-targets:min-h-11 large-targets:items-center justify-between gap-2 border-0 border-s-4 border-transparent bg-transparent '
      + 'py-1.5 pe-2 ps-2 text-start type-body text-content-primary [--ds-focus-offset:-2px] hover:bg-surface-base '
      + 'aria-selected:bg-surface-base aria-selected:type-strong',
    partCount: 'type-data text-content-muted',
    // In a narrow index the parts give way to the pages of the one chosen.
    partTitle: 'mx-3 mb-2 type-heading-3 sm:hidden',
    overview: 'mt-8 px-3',
    // Pages a search finds inside a section, under it.
    inside: 'mt-1 mb-3 ms-3 list-none border-s-2 p-0',
    via: 'type-note',
    preview: 'sticky top-0 hidden self-start border border-edge-default bg-surface-base md:[@media(hover:hover)]:block',
    frame: 'relative h-44 overflow-hidden border-b border-edge-default',
    art: 'absolute top-0 start-0 w-max max-w-104 min-w-24 origin-top-left rtl:origin-top-right [--way:1] rtl:[--way:-1]',
    // Where the panel has no room, a list with previews is tiles: at least two across, each with its picture over its name.
    pictures: 'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(7rem,50%-0.375rem),1fr))] gap-3 p-0 px-3 max-[24rem]:gap-2',
    // The link is the whole tile, with room kept for the picture, which lies over it: a link cannot hold what may have links in it.
    picture:
      'pointer-events-none absolute inset-x-px top-px flex aspect-4/3 items-center justify-center overflow-hidden border-b border-edge-default bg-surface-base '
      + 'text-content-muted strong:inset-x-0.5 strong:top-0.5',
    options: 'flex items-center border-b border-edge-default ps-3 type-note',
    option: 'min-w-0 flex-1 truncate',
    optionCount: 'px-2 text-content-muted tabular-nums',
    step:
      'flex size-8 shrink-0 cursor-pointer items-center justify-center border-0 border-s border-edge-default bg-transparent p-0 '
      + 'text-content-primary hover:bg-content-primary hover:text-surface-base',
    about: 'p-3',
    aboutLabel: 'm-0 type-heading-3',
    aboutText: 'm-0 mt-1 type-note text-content-secondary',
    // The groups follow the sheet across, one after another.
    group:
      'min-w-0 transition-transform duration-(--ds-duration-considered) ease-brutalist '
      + 'nth-2:delay-75 nth-3:delay-150 nth-[n+4]:delay-200 motion-reduce:transition-none',
    headingRow: 'mx-3 mb-2 flex border-b border-edge-default',
    heading: 'm-0 type-group text-content-secondary',
    // The group's colour, under its name and under a landing page's title. It is
    // as wide as the words and lies on the hairline that carries on to the end of the row.
    underline: '-mb-px min-w-0 border-b-2 pb-1.5',
    list: 'm-0 list-none p-0',
    // A page's own content, on the line its entries' labels start on.
    panel: 'px-3 py-2 type-body',
    entry:
      'flex min-h-11 w-full items-center gap-3 border-0 bg-transparent px-3 py-1 text-start type-body [@media(pointer:fine)]:min-h-9 large-targets:min-h-11! '
      + 'cursor-pointer text-content-primary no-underline hover:bg-surface-base aria-[current=page]:type-strong aria-[current=true]:type-strong',
    // In a launcher an entry is a flat tile. Its border is there for the hover, the search and the
    // current page, whose line is what says so without the colour.
    tile:
      'relative flex size-full min-w-0 cursor-pointer flex-col justify-between gap-1 overflow-hidden border-2 border-transparent bg-surface-raised p-2 '
      + 'text-start text-content-primary no-underline hover:border-edge-default',
    tileIcon: 'size-7',
    // The name is first for whoever hears it, and under the figure for whoever sees it.
    tileBody: 'flex min-w-0 flex-col gap-0.5',
    tileName: 'line-clamp-2 max-w-full type-label wrap-anywhere',
    figure: 'line-clamp-2 type-stat leading-tight wrap-anywhere',
    tileText: 'line-clamp-2 type-note wrap-anywhere',
    tileDetail: 'absolute top-1.5 end-1.5',
    // At least two across, whatever the width and the text size, because a wide tile is two.
    tiles:
      'm-0 grid list-none auto-rows-[minmax(5.25rem,auto)] grid-cols-[repeat(auto-fill,minmax(min(5.25rem,50%-0.25rem),1fr))] gap-2 p-0 px-3 '
      // A narrow launcher is touched and not tabbed through, so there a small tile may fill a gap before it.
      + 'max-sm:grid-flow-dense',
    /*
     * The dock: hidden under the bottom edge, for a pointer that can hover. What
     * is left showing is a handle. Only the handle can be reached for, so the
     * page beside it still takes the pointer.
     */
    dock:
      'group/dock pointer-events-none absolute bottom-0 left-1/2 z-top hidden -translate-x-1/2 justify-center '
      + 'data-dismissed:invisible lg:[@media(hover:hover)]:flex print:hidden!',
    handle:
      'pointer-events-auto absolute bottom-0 flex h-5 w-28 items-center justify-center gap-2 border border-b-0 strong:border-2 strong:border-b-0 '
      + 'border-edge-default strong:border-edge-strong bg-surface-raised group-focus-within/dock:opacity-0 group-hover/dock:opacity-0',
    // It waits a moment before it goes, so a pointer that strays does not lose it.
    raise:
      'translate-y-full pb-4 transition-transform delay-200 duration-(--ds-duration-quick) ease-brutalist group-focus-within/dock:pointer-events-auto '
      + 'group-focus-within/dock:translate-y-0 group-focus-within/dock:delay-0 group-hover/dock:pointer-events-auto group-hover/dock:translate-y-0 '
      + 'group-hover/dock:delay-0 motion-reduce:transition-none',
    docked: 'm-0 flex list-none border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised p-0 shadow-hard-sm',
    dockEntry:
      'relative flex h-16 w-20 cursor-pointer flex-col items-center justify-center gap-1 border-0 border-b-2 border-transparent bg-transparent px-1 '
      + 'type-note text-content-primary no-underline [--ds-focus-offset:-4px] not-data-filled:hover:bg-surface-sunken aria-[current=page]:border-current aria-[current=page]:type-strong',
    count: 'flex h-4 min-w-4 items-center justify-center px-1 type-label leading-none tabular-nums',
    icon: 'size-5 shrink-0',
    // Where an icon would be, or the arrow of a section, so a group's columns line up.
    arrow: 'size-5 shrink-0',
    // The detail sits at the end of the label's line, or under it when the two do not fit.
    body: 'flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3',
    label: 'min-w-0',
    description: 'basis-full type-note text-content-secondary',
    detail: 'shrink-0 type-note tabular-nums',
    chip: 'px-1.5 type-label',
    // Laid over the last of what shows, so the list does not change length when it comes and goes.
    more:
      'absolute inset-x-0 bottom-0 flex min-h-11 cursor-pointer items-center gap-2 border-0 border-t border-edge-default '
      + 'bg-surface-sunken pe-6 ps-16 text-start type-note text-content-secondary hover:text-content-primary',
    status: 'pe-12 ps-16 type-note text-content-secondary not-empty:pb-6',
    sheet:
      'absolute inset-0 bg-surface-base transition-transform duration-(--ds-duration-considered) ease-brutalist '
      + 'motion-reduce:transition-none',
    // The sheet's edge, out of view until the sheet moves.
    edge: 'absolute inset-y-0 -start-px w-px bg-edge-default strong:-start-0.5 strong:w-0.5 strong:bg-edge-strong',
    back: 'absolute inset-y-0 end-0 start-(--shell-aside) z-overlay cursor-pointer border-0 bg-transparent',
  },
  variants: {
    // Entries beside a list of parts: many, so small.
    small: { true: { entry: 'min-h-8 py-0.5 [@media(pointer:fine)]:min-h-8' } },
    pictured: {
      true: {
        entry: 'h-full flex-col items-stretch gap-0 border border-edge-default px-2 pt-[75%] pb-2 leading-snug max-[24rem]:px-1.5 max-[24rem]:type-note strong:border-2 [@media(pointer:fine)]:min-h-11',
        label: 'wrap-anywhere',
      },
    },
    menu: {
      index: {},
      // Four small tiles to a row, so it needs less width, and the page keeps the rest.
      launcher: { root: '[--shell-aside:min(100%-4.5rem,30rem)]', nav: 'pe-3 ps-2', groups: 'sm:grid-cols-1' },
    },
    // A figure needs the room of four tiles, a few words that of two, in which the picture is beside them.
    size: {
      small: {},
      wide: { tile: 'flex-row items-center justify-start gap-3', tileBody: 'flex-1' },
      large: { tileIcon: 'size-10', tileName: 'order-last mt-1' },
    },
    // The one coloured tile. It has no accent, so nothing on it takes the group's colour.
    filled: { true: { tile: 'hover:border-content-primary aria-[current]:border-b-current' } },
    // With a dock, a pointer that can hover opens the index from there, and the corner is the page's.
    docked: { true: { corner: 'lg:[@media(hover:hover)]:not-aria-expanded:hidden' } },
    previewed: {
      true: {
        nav: 'md:[@media(hover:hover)]:grid-cols-[minmax(0,1fr)_16rem]',
        groups: 'md:[@media(hover:hover)]:grid-cols-1',
        beside: 'md:[@media(hover:hover)]:grid-cols-[minmax(0,1fr)_16rem]',
        parts: 'md:[@media(hover:hover)]:grid-cols-[10rem_minmax(0,1fr)]',
      },
    },
    open: {
      true: { sheet: 'translate-x-(--shell-aside) rtl:-translate-x-(--shell-aside)' },
      // Hidden only once the sheet is back over it, and shown at once: a
      // field that is still `visibility: hidden` cannot take focus.
      // Printed closed, there is only the page, at its full length. Printed
      // open, it is what the screen shows.
      false: {
        root: 'print:h-auto print:overflow-visible',
        corner: 'print:hidden',
        sheet: 'print:static',
        group: '-translate-x-8 rtl:translate-x-8',
        index: 'invisible print:hidden transition-[visibility] duration-(--ds-duration-considered) motion-reduce:transition-none',
      },
    },
    // A focus ring is in the group's colour, so it is never a second one beside it.
    accent: {
      primary: {
        corner: 'outline-accent-primary! hover:text-accent-primary',
        searchRow: 'has-focus-visible:border-accent-primary',
        search: 'caret-accent-primary',
        mark: '[&_[data-part=lead]]:text-accent-primary',
        underline: 'border-accent-primary',
        // The group's colour is already under the title, so it answers in colour and not with an underline.
        out: 'outline-accent-primary!',
        landingLink: 'outline-accent-primary! hover:text-accent-primary',
        inside: 'border-accent-primary',
        part: 'outline-accent-primary! aria-selected:border-accent-primary',
        tile: 'outline-accent-primary! aria-[current]:border-b-accent-primary',
        tileName: 'in-aria-[current]:text-accent-primary',
        dockEntry: 'outline-accent-primary! hover:text-accent-primary aria-[current=page]:text-accent-primary',
        entry: 'outline-accent-primary! aria-[current=page]:text-accent-primary aria-[current=true]:text-accent-primary hover:text-accent-primary',
      },
      secondary: {
        corner: 'outline-accent-secondary! hover:text-accent-secondary',
        searchRow: 'has-focus-visible:border-accent-secondary',
        search: 'caret-accent-secondary',
        mark: '[&_[data-part=lead]]:text-accent-secondary',
        underline: 'border-accent-secondary',
        out: 'outline-accent-secondary!',
        landingLink: 'outline-accent-secondary! hover:text-accent-secondary',
        inside: 'border-accent-secondary',
        part: 'outline-accent-secondary! aria-selected:border-accent-secondary',
        tile: 'outline-accent-secondary! aria-[current]:border-b-accent-secondary',
        tileName: 'in-aria-[current]:text-accent-secondary',
        dockEntry: 'outline-accent-secondary! hover:text-accent-secondary aria-[current=page]:text-accent-secondary',
        entry: 'outline-accent-secondary! aria-[current=page]:text-accent-secondary aria-[current=true]:text-accent-secondary hover:text-accent-secondary',
      },
      tertiary: {
        corner: 'outline-accent-tertiary! hover:text-accent-tertiary',
        searchRow: 'has-focus-visible:border-accent-tertiary',
        search: 'caret-accent-tertiary',
        mark: '[&_[data-part=lead]]:text-accent-tertiary',
        underline: 'border-accent-tertiary',
        out: 'outline-accent-tertiary!',
        landingLink: 'outline-accent-tertiary! hover:text-accent-tertiary',
        inside: 'border-accent-tertiary',
        part: 'outline-accent-tertiary! aria-selected:border-accent-tertiary',
        tile: 'outline-accent-tertiary! aria-[current]:border-b-accent-tertiary',
        tileName: 'in-aria-[current]:text-accent-tertiary',
        dockEntry: 'outline-accent-tertiary! hover:text-accent-tertiary aria-[current=page]:text-accent-tertiary',
        entry: 'outline-accent-tertiary! aria-[current=page]:text-accent-tertiary aria-[current=true]:text-accent-tertiary hover:text-accent-tertiary',
      },
    },
    found: {
      first: {},
      yes: {},
      no: { entry: 'opacity-30', tile: 'opacity-30', picture: 'opacity-30' },
    },
  },
  compoundVariants: [
    { found: 'first', accent: 'primary', class: { entry: 'bg-surface-base text-accent-primary', tile: 'border-accent-primary!' } },
    { found: 'first', accent: 'secondary', class: { entry: 'bg-surface-base text-accent-secondary', tile: 'border-accent-secondary!' } },
    { found: 'first', accent: 'tertiary', class: { entry: 'bg-surface-base text-accent-tertiary', tile: 'border-accent-tertiary!' } },
    { found: 'first', filled: true, class: { tile: 'border-content-primary!' } },
  ],
});

/** What a `ShellPanel` gives the shell. The content stays the page's, drawn through a portal into `setHost`'s element. */
interface Panel {
  label: string;
  items: readonly ShellPanelItem[];
  accent?: AppShellAccent;
  hasContent: boolean;
  setHost: (host: HTMLElement | null) => void;
}

// Two contexts, because this one never changes: a panel that adds itself must
// not be rendered again by the shell taking it in.
const PanelsContext = createContext<{ put: (id: string, panel: Panel) => void; remove: (id: string) => void } | null>(null);

/** The shell a component is inside. */
export interface AppShellState {
  /** Whether the index is showing. */
  open: boolean;
  /** Show or put away the index. */
  setOpen: (open: boolean) => void;
  /** The colour of the current page's group. */
  accent: AppShellAccent;
}

const ShellContext = createContext<AppShellState | null>(null);

// Its value changes only with what is in it. A page that reads it and adds a
// panel would otherwise be drawn again by its own panel arriving, for ever.
function ShellState({ open, setOpen, accent, children }: AppShellState & { children: ReactNode }) {
  const value = useMemo(() => ({ open, setOpen, accent }), [open, setOpen, accent]);
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

/**
 * The `AppShell` around a component, or `null` outside one. For content in a
 * `ShellPanel` that closes the index when it is done with, for a page's own
 * button that opens it, and for a chart that wears the section's colour.
 */
export function useAppShell(): AppShellState | null {
  return useContext(ShellContext);
}

// Not `accentFillClass`: that turns to another colour under the pointer, and here the colour is what is said.
const FILL: Record<AppShellAccent | NonNullable<AppShellPage['noteIntent']>, string> = {
  primary: 'bg-accent-primary text-content-inverse',
  secondary: 'bg-accent-secondary text-content-inverse',
  tertiary: 'bg-accent-tertiary text-content-inverse',
  info: 'bg-intent-info text-content-inverse',
  success: 'bg-intent-success text-content-inverse',
  warning: 'bg-intent-warning text-content-inverse',
  danger: 'bg-intent-danger text-content-inverse',
};

/** An entry's icon, or its first letter if it has none. */
function Picture({ item, className }: { item: ShellPanelItem; className: string }) {
  if (item.icon) return <item.icon className={cn('shrink-0', className)} />;
  return <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center type-heading-3', className)}>{item.label.charAt(0)}</span>;
}

/**
 * What needs acting on, beside a picture: the number its note starts with, or
 * a mark alone. The words are there for a screen reader and on hover.
 */
function Count({ item }: { item: Pick<AppShellPage, 'note' | 'noteIntent'> }) {
  if (!item.noteIntent) return null;
  const note = String(item.note ?? '');
  const number = /^\d+/.exec(note)?.[0];
  return (
    <span title={note} className={shell().count({ class: FILL[item.noteIntent] })}>
      {number}
      <span className="sr-only">{number === undefined ? note : note.slice(number.length)}</span>
    </span>
  );
}

interface DockProps {
  label: string;
  pages: readonly { item: AppShellPage; accent: AppShellAccent }[];
  /** The most pressing thing in the pages that are not here. It shows on the last button. */
  elsewhere?: ShellPanelItem;
  activeId?: string;
  highlight: AppShellHighlight;
  onChoose: (id: string) => (event: MouseEvent) => void;
  onMenu: () => void;
  menuRef: Ref<HTMLButtonElement>;
  messages: MessagesOf<'appShell'>;
}

/** The pages gone between all day, under the bottom edge until they are reached for. */
function Dock({ label, pages, elsewhere, activeId, highlight, onChoose, onMenu, menuRef, messages }: DockProps) {
  const styles = shell();
  const allName = !elsewhere
    ? messages.allName({ label })
    : elsewhere.note == null
      ? messages.allNameLook({ page: elsewhere.label, label })
      : messages.allNameNote({ note: String(elsewhere.note), page: elsewhere.label, label });
  // Escape puts it away under a pointer that is still on it, until the pointer or the focus comes back.
  const [dismissed, setDismissed] = useState(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || !nav.current?.matches(':hover, :focus-within')) return;
      (document.activeElement as HTMLElement | null)?.blur();
      setDismissed(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  useEffect(() => {
    if (!dismissed) return;
    const back = (event: PointerEvent) => {
      const at = nav.current?.getBoundingClientRect();
      if (!at || event.clientY < at.top || event.clientX < at.left || event.clientX > at.right) setDismissed(false);
    };
    const onTab = (event: globalThis.KeyboardEvent) => event.key === 'Tab' && setDismissed(false);
    window.addEventListener('pointermove', back);
    window.addEventListener('keydown', onTab);
    return () => {
      window.removeEventListener('pointermove', back);
      window.removeEventListener('keydown', onTab);
    };
  }, [dismissed]);
  const urgent = mostUrgent([...pages.map(({ item }) => item), ...(elsewhere ? [elsewhere] : [])]);
  return (
    <nav ref={nav} data-slot="app-shell-dock" data-dismissed={dismissed ? '' : undefined} aria-label={messages.dock({ label })} className={styles.dock()}>
      {/* What needs acting on shows on the handle too, or hiding the dock would hide it. */}
      <span aria-hidden="true" data-slot="app-shell-handle" className={styles.handle()}>
        <span className="h-px w-10 bg-content-secondary" />
        {urgent && <Count item={urgent} />}
      </span>
      <div className={styles.raise()}>
        <ul className={styles.docked()}>
          {pages.map(({ item, accent }) => {
            const current = item.id === activeId;
            const filled = highlight === 'current' ? current : item.id === urgent?.id;
            const fill = filled && FILL[highlight === 'current' ? accent : item.noteIntent!];
            return (
              <li key={item.id}>
                <SiteLink
                  href={item.href}
                  current={current}
                  onClick={onChoose(item.id)}
                  data-id={item.id}
                  data-filled={filled ? '' : undefined}
                  className={shell(filled ? {} : { accent }).dockEntry({ class: fill })}
                >
                  {/* The colour is the name's. The picture keeps the ink. */}
                  <Picture item={item} className={cn('size-6', !filled && 'text-content-primary')} />
                  <span className="max-w-full truncate">{item.label}</span>
                  {item.noteIntent && <span className="absolute top-1 end-3"><Count item={item} /></span>}
                </SiteLink>
              </li>
            );
          })}
          <li className="border-s border-edge-default">
            <button ref={menuRef} type="button" aria-label={allName} aria-expanded={false} className={styles.dockEntry()} onClick={onMenu}>
              <AppsIcon className="size-6" />
              <span aria-hidden="true">{messages.all}</span>{' '}
              {elsewhere && <span className="absolute top-1 end-3" aria-hidden="true"><Count item={elsewhere} /></span>}
            </button>
          </li>
        </ul>
      </div>
    </nav>
  );
}

/** A group as the index draws it: the application's, or a panel a page added. */
interface DrawnGroup extends Omit<AppShellGroup, 'items' | 'accent'> {
  key: string;
  accent: AppShellAccent;
  items: readonly (ShellPanelItem)[];
  panel?: Panel;
}

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /**
   * What the index is called — "Rig menu". The accessible name of the corner
   * control and of the navigation it opens.
   */
  label: string;
  /** Every destination in the application. The index is its only navigation. */
  groups: readonly AppShellGroup[];
  /** The entry for the current page. Marked `aria-current="page"`, and read out with the corner control's name. */
  activeId?: string;
  /**
   * The page: a `ShellPage`. A page that brings its own `<main>` can be any
   * element that fills the shell and scrolls itself; put `data-chrome="bar"` on
   * it if its first 56px are a bar, and the control sits flush in that corner.
   */
  children: ReactNode;
  /**
   * Small choices about the application itself: theme, density, text size. They
   * and `facts` are the menu's footer; `footer` says how it is shown. Leave
   * the theme out under an `A11yProvider`: `accessibility` offers it.
   */
  settings?: readonly AppShellSetting[];
  /** What is so about the application: the version, the connection, who is signed in. */
  facts?: readonly AppShellFact[];
  /**
   * How `settings` and `facts` are shown to someone with a wide screen and a
   * mouse. `bar`, the default, is a status bar across the window: dense, for
   * people who live in the application. `corner` keeps them behind one control
   * in the bottom left. Touch and narrow screens always have the corner.
   */
  footer?: 'bar' | 'corner';
  /**
   * Offer the reader's accessibility settings in the footer, the theme with
   * them, under an `A11yProvider`. On by default. Turn it off where the page already offers
   * them, as `DocsHeader` does, so that they are in one place.
   */
  accessibility?: boolean;
  /**
   * What every entry shows with its label. `['status']` by default; `[]` for
   * labels alone. One choice for the whole index, not one per entry: an entry
   * with nothing to show for a part leaves it empty.
   */
  show?: readonly AppShellDetail[];
  /**
   * Draws the end of every entry's line instead of its status: a shortcut, an
   * owner, a sparkline. Called for each entry with the same rules, so look up
   * what is needed by `item.id`; return `null` for nothing. Keep it to text and
   * marks, because the entry around it is a link.
   */
  renderDetail?: (item: ShellPanelItem) => ReactNode;
  /**
   * How the entries are drawn. `index`, the default, is a list, for any number
   * of them. `launcher` is a tile for each, with its icon, and bigger where the
   * entry has something `live` to say: for an application whose pages can be
   * told apart by a picture, some twenty at most. Sections, search and
   * `ShellPanel` work the same in both.
   */
  menu?: 'index' | 'launcher';
  /**
   * What the one filled tile of a launcher, and of the dock, tells the reader.
   * `urgent`, the default, is the most pressing thing there is: with nothing
   * to act on, nothing is filled. `current` is the page they are on. Either way
   * what needs acting on has its count, and the current page a line.
   */
  highlight?: AppShellHighlight;
  /**
   * The few pages people go between all day, by `id`: three to five. With a
   * mouse on a wide screen they are a dock, hidden under the bottom edge until
   * the pointer or the Tab key reaches it, and its last button opens the menu.
   * It takes the place of the corner control. Touch and narrow screens keep the
   * corner. A section needs an `href` to be here.
   */
  dock?: readonly string[];
  /** The search field's prompt. The `searchPlaceholder` message by default: `Go to…`. */
  searchPlaceholder?: string;
  /** Whether the index is showing, controlled. Leave it unset and the shell keeps its own state. */
  open?: boolean;
  /** Show the index on first render, uncontrolled. */
  defaultOpen?: boolean;
  /** Called with the next state: the corner control, the shortcut, Escape, a press on the page, a choice. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Called with a page's `id` when it is chosen, here or in the dock, and its
   * link is then not followed. For an application that changes view without a
   * router. A link that opens another tab, an email or a call is still
   * followed. To give every link to a router, use a `LinkProvider`.
   */
  onNavigate?: (id: string) => void;
  /** Open and close on Ctrl+K, or Command+K on an Apple device. On by default; turn it off if the application uses it. */
  shortcut?: boolean;
  /** Merged into the root's classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'appShell'>;
  /** `dense` for an application people work in all day: its titles are smaller. See `docs/adr/0017-type-is-asked-for-by-role.md`. */
  'data-type-set'?: TypeSet;
}

/*
 * The footer, twice: a bar for a mouse on a wide screen, one control for a
 * finger. CSS picks, so the server's markup is right before any script runs.
 */
const foot = recipe({
  slots: {
    // Over the page as well as the index, and only while the index is open. A line and the page's ground, so it is
    // the quietest thing there and an intent in it stands out.
    // It clips, so the focus ring is drawn inside.
    bar:
      'absolute inset-x-0 bottom-0 z-top hidden h-8 items-center border-t strong:border-t-2 border-edge-default strong:border-edge-strong bg-surface-base overflow-x-auto px-1 whitespace-nowrap text-content-primary '
      + '[--ds-focus-offset:-2px] lg:[@media(pointer:fine)]:flex '
      + 'transition-[translate,visibility] duration-(--ds-duration-considered) ease-brutalist motion-reduce:transition-none',
    segment:
      'flex shrink-0 items-center gap-1.5 self-stretch border-0 bg-transparent px-3 type-note text-inherit tabular-nums',
    // Opens something, so it answers the pointer and stays lit while what it opened is showing.
    opens: 'cursor-pointer hover:bg-content-primary hover:text-surface-base data-popup-open:bg-content-primary data-popup-open:text-surface-base',
    chip: 'px-1.5 type-strong',
    corner: 'group/foot flex h-14 shrink-0 cursor-pointer items-center self-start border-0 bg-transparent p-0 text-start',
    // The top corner's twin, in the corner below it.
    square:
      'flex size-14 shrink-0 items-center justify-center border-t border-e strong:border-t-2 strong:border-e-2 border-edge-default strong:border-edge-strong bg-surface-base text-content-primary '
      + 'group-hover/foot:bg-surface-sunken group-hover/foot:text-accent-primary group-data-popup-open/foot:text-accent-primary',
    summary: 'flex items-center gap-3 ps-2 type-body text-content-secondary group-hover/foot:text-content-primary',
    row: 'flex flex-wrap items-baseline justify-between gap-x-4',
    detail: 'mt-1 basis-full type-note text-content-secondary',
  },
  variants: {
    open: { true: {}, false: { bar: 'invisible translate-y-full' } },
    always: { true: {}, false: { corner: 'lg:[@media(pointer:fine)]:hidden' } },
  },
});

interface FooterProps {
  settings: readonly AppShellSetting[];
  facts: readonly AppShellFact[];
  /** The reader's settings, where they are offered here. */
  a11y: A11yContextValue | undefined;
  messages: MessagesOf<'appShell'>;
}

const chosen = ({ choices, value }: AppShellSetting) => choices.find((choice) => choice.value === value)?.label ?? value;

function FooterBar({ settings, facts, a11y, open, messages }: FooterProps & { open: boolean }) {
  const styles = foot({ open });
  return (
    <div data-slot="app-shell-bar" className={styles.bar()}>
      {settings.map((setting) => (
        <Menu
          key={setting.label}
          side="top"
          trigger={(
            <button type="button" className={styles.segment({ class: styles.opens() })}>
              {setting.label}
              {' '}
              <strong>{chosen(setting)}</strong>
            </button>
          )}
        >
          <MenuRadioGroup label={setting.label} value={setting.value} onValueChange={setting.onValueChange}>
            {setting.choices.map((choice) => (
              <MenuRadioItem key={choice.value} value={choice.value} closeOnClick>{choice.label}</MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </Menu>
      ))}
      {a11y && (
        <DisplayPanel
          side="top"
          trigger={(
            <button type="button" className={styles.segment({ class: styles.opens() })}>
              {messages.display}
              {' '}
              <strong>{describeA11y(a11y.state)}</strong>
            </button>
          )}
        />
      )}
      {facts.map((fact, at) => {
        const far = at === 0 && 'ms-auto';
        const shown = (
          <>
            {fact.label}
            {' '}
            {fact.intent
              ? <span className={styles.chip({ class: accentFillClass(fact.intent) })}>{fact.value}</span>
              : <strong>{fact.value}</strong>}
          </>
        );
        return fact.detail == null ? (
          <span key={fact.label} className={styles.segment({ class: far })}>{shown}</span>
        ) : (
          <Popover
            key={fact.label}
            side="top"
            align="end"
            title={fact.label}
            trigger={<button type="button" className={styles.segment({ class: [styles.opens(), far] })}>{shown}</button>}
          >
            {fact.detail}
          </Popover>
        );
      })}
    </div>
  );
}

function FooterCorner({ settings, facts, a11y, always, messages }: FooterProps & { always: boolean }) {
  const styles = foot({ always });
  const urgent = facts.filter((fact) => fact.intent === 'danger' || fact.intent === 'warning');
  // With the reader's settings in it, it is the panel every other button opens, and has its name.
  const name = a11y ? messages.display : messages.options;
  return (
    <DisplayPanel
      side="top"
      title={name}
      settings={settings}
      accessibility={a11y !== undefined}
      trigger={(
        <button type="button" data-slot="app-shell-options" className={styles.corner()}>
          <span className={styles.square()}><SlidersIcon size="md" /></span>
          <span className={styles.summary()}>
            <span>
              <span className={cn(settings.length > 0 && 'sr-only')}>{`${name} `}</span>
              {[...settings.map(chosen), ...(a11y && a11yChanged(a11y.state) ? [describeA11y(a11y.state)] : [])].join(', ')}
            </span>
            {urgent.map((fact) => (
              <span key={fact.label} className={cn('px-1.5 type-data type-strong', accentFillClass(fact.intent))}>{fact.value}</span>
            ))}
          </span>
        </button>
      )}
    >
      {facts.length > 0 && (
        <dl className={cn('m-0 grid gap-3', (settings.length > 0 || a11y) && 'border-t-2 border-edge-subtle pt-4')}>
          {facts.map((fact) => (
            <div key={fact.label} className={styles.row()}>
              <dt className="text-content-secondary">{fact.label}</dt>
              <dd className={cn('m-0 type-strong', fact.intent && ['px-1.5', accentFillClass(fact.intent)])}>{fact.value}</dd>
              {fact.detail != null && <dd className={cn('m-0', styles.detail())}>{fact.detail}</dd>}
            </div>
          ))}
        </dl>
      )}
    </DisplayPanel>
  );
}

// On the server there is nothing to measure, and React says so once for every layout effect.
const useMeasure = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** How long a pointer rests on an entry before it is previewed, so crossing the list on the way somewhere changes nothing. */
const REST = 90;

/** A preview, scaled down to fit its frame. `least` is as small as it may get, and what does not fit then is cut off. */
function Fitted({ children, className, gap, least = 0 }: { children: ReactNode; className: string; gap: number; least?: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  useMeasure(() => {
    const from = art.current;
    const into = frame.current;
    if (!from || !into) return;
    from.toggleAttribute('inert', true);
    const fit = () => {
      const scale = Math.max(least, Math.min(1, (into.clientWidth - gap * 2) / from.scrollWidth, (into.clientHeight - gap * 2) / from.scrollHeight));
      const middle = (room: number, size: number) => Math.max(gap, (room - size * scale) / 2);
      // Right to left it is laid out from the other edge, so it comes in from there. In CSS, so that it follows a page that turns.
      from.style.transform = `translate(calc(${middle(into.clientWidth, from.scrollWidth)}px * var(--way)), ${middle(into.clientHeight, from.scrollHeight)}px) scale(${scale})`;
    };
    fit();
    // What is drawn may arrive late, or change size once it has its data.
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(fit);
    watcher.observe(from);
    watcher.observe(into);
    return () => watcher.disconnect();
  }, [children, gap, least]);
  return (
    <div ref={frame} aria-hidden="true" className={className}>
      <div ref={art} className={shell().art()}><Suspense>{children}</Suspense></div>
    </div>
  );
}

interface PreviewProps {
  item: ShellPanelItem;
  at: number;
  onStep: (by: number) => void;
  messages: MessagesOf<'appShell'>;
}

/** What one entry looks like, beside the list it is in. */
function Preview({ item, at, onStep, messages }: PreviewProps) {
  const styles = shell();
  const options = previewsOf(item);
  const option = options[at];
  return (
    <div data-slot="app-shell-preview" className={styles.preview()}>
      {option && <Fitted className={styles.frame()} gap={12} least={0.4}>{option.content}</Fitted>}
      {option && options.length > 1 && (
        <div className={styles.options()}>
          <span className={styles.option()}>{option.label}</span>
          <span className={styles.optionCount()}>{messages.previewCount({ at: at + 1, total: options.length })}</span>
          {/* The arrow keys do this from the entry, so these are no tab stops. */}
          <button type="button" tabIndex={-1} aria-label={messages.previousPreview} className={styles.step()} onClick={() => onStep(-1)}><ArrowLeftIcon size="sm" /></button>
          <button type="button" tabIndex={-1} aria-label={messages.nextPreview} className={styles.step()} onClick={() => onStep(1)}><ArrowRightIcon size="sm" /></button>
        </div>
      )}
      <div className={styles.about()}>
        <p className={styles.aboutLabel()}>{item.label}</p>
        {item.description && <p className={styles.aboutText()}>{item.description}</p>}
      </div>
    </div>
  );
}

// The scrollers' padding. With no more than this out of view, nothing is.
const SCROLL_PADDING = 24;

/**
 * Says the index goes on below what shows, and names the groups that are
 * wholly out of view: a list cut between two groups looks like one that has
 * ended. Pressing it moves on by most of a screen. The entries are all there
 * for the keyboard and a screen reader, so this is no tab stop.
 */
function MoreBelow({ scroller, messages }: { scroller: HTMLElement | null; messages: MessagesOf<'appShell'> }) {
  const styles = shell();
  const strip = useRef<HTMLButtonElement>(null);
  // `null` when everything is in view, and empty when what is below is the rest of what shows.
  const [below, setBelow] = useState<string | null>(null);
  // On every render, because what the shell lists changes with a search or a step.
  useMeasure(() => {
    if (!scroller) return;
    const measure = () => {
      if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= SCROLL_PADDING) return setBelow(null);
      const end = scroller.getBoundingClientRect().bottom - (strip.current?.offsetHeight ?? 0);
      const headings = [...scroller.querySelectorAll('[data-slot="app-shell-group"]')];
      setBelow(headings.filter((one) => one.getBoundingClientRect().top >= end).map((one) => one.textContent).join(', '));
    };
    measure();
    scroller.addEventListener('scroll', measure, { passive: true });
    const watcher = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    for (const one of [scroller, ...scroller.children]) watcher?.observe(one);
    return () => {
      scroller.removeEventListener('scroll', measure);
      watcher?.disconnect();
    };
  });
  return (
    <div className="relative">
      {below !== null && (
        <button
          ref={strip}
          type="button"
          tabIndex={-1}
          data-slot="app-shell-more"
          aria-label={below ? messages.moreBelowNamed({ groups: below }) : messages.moreBelow}
          className={styles.more()}
          onClick={() => scroller?.scrollBy({ top: scroller.clientHeight * 0.8 })}
        >
          <ChevronDownIcon size="sm" />
          <span className="truncate">{below || messages.more}</span>
        </button>
      )}
    </div>
  );
}

/**
 * The application layout with no permanent chrome.
 *
 * The page is a sheet lying on an index of everywhere else. One control stays
 * in the top left corner; it moves the page aside, and the index is what was
 * under it. The page stays in view and one press away, so this is a
 * disclosure rather than a dialog: nothing is stacked over the work.
 *
 * ## The page decides how much chrome it gets
 *
 * There is no setting on the shell for "bar" or "icon". A `ShellPage` with
 * nothing to keep on screen gets the icon alone, floating in the page's own
 * margin, and its title scrolls away with the rest of it. A page that passes
 * `context` gets a bar to hold it. Below desktop width there is no margin to
 * float in, so every page has the bar. The control is in the same place in
 * all three, and never over the page's content.
 *
 * ## Colour says where you are
 *
 * Each group has an accent. The corner wears the current group's, so the
 * section is readable from the page without opening anything.
 *
 * ## The footer suits the hand
 *
 * `settings` and `facts` are given once. With a wide screen and a mouse they
 * are a status bar; by touch, or with `footer="corner"`, one control in the
 * bottom left opens them all. Under an `A11yProvider` the reader's
 * accessibility settings and theme are there too, unless `accessibility` is off.
 *
 * ## A section is stepped into
 *
 * An item with `items`, `groups` or an `overview` is a section. Choosing it
 * replaces the index with its landing page: the way back, its title, its pages,
 * and whatever the application adds. A section can hold sections. The index
 * opens in the one that holds the current page.
 *
 * ## The data decides the form
 *
 * There is no setting for how the index is arranged. `items` in an item make it
 * a section; `groups` in one list its parts with the pages of one beside them; a
 * `preview` on any entry gives the list a panel that shows it or, on a phone and
 * a touch screen, makes the list tiles with the pictures on them. Each works at any
 * depth, with the others, in the application's groups and in a `ShellPanel`.
 *
 * The keys are the same in every form. Up and down walk a list, right goes
 * further in, left comes back out: section, part, page, and the page's previews.
 *
 * ## A page adds to it
 *
 * `groups` is the application's, given once. A `ShellPanel` anywhere in the
 * page adds that page's own entries and content while it is mounted.
 *
 * ## Pages gone between all day
 *
 * `dock` names a few. With a mouse on a wide screen they lie under the bottom
 * edge and rise when the pointer reaches it. What needs acting on in them shows
 * on the handle that is left. `menu="launcher"` draws the whole index as
 * tiles, and an entry's `live` gives its tile a figure or a few words. `highlight`
 * says what the one coloured tile means.
 *
 * ## What it costs
 *
 * Navigation is one press further away than in a sidebar, and what needs acting on is
 * not seen until the index is open. An application that must interrupt uses `Toast`.
 * A short list comes first: past about six entries, group them or make a section.
 *
 * @example
 * ```tsx
 * <AppShell label="Rig menu" activeId="jobs" groups={groups}>
 *   <ShellPage title="Jobs" actions={<Button size="sm">Run due jobs</Button>}>…</ShellPage>
 * </AppShell>
 * ```
 */
export function AppShell(
  {
    ref,
    label,
    groups,
    activeId,
    children,
    settings = [],
    facts = [],
    footer = 'bar',
    accessibility = true,
    show = ['status'],
    renderDetail,
    menu = 'index',
    highlight = 'urgent',
    dock,
    searchPlaceholder,
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    onNavigate,
    shortcut = true,
    className,
    labels,
    [TYPE_SET_ATTRIBUTE]: typeSet,
    ...props
  }: AppShellProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('appShell', appShellMessages, labels);
  const inheritedTypeSet = useContext(PortalTypeSetContext);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = controlledOpen ?? ownOpen;
  const [text, setText] = useState('');
  // What the page being shown adds. In the order they were added, however often one changes.
  const [panels, setPanels] = useState<ReadonlyMap<string, Panel>>(() => new Map());
  // The sections stepped through, by id. It opens where you are.
  const home = () => trailTo([...groups, ...panels.values()].flatMap((group): readonly ShellPanelItem[] => group.items), activeId);
  const [trail, setTrail] = useState(home);
  const inside = trail.at(-1);
  // Each step in, with the trail, the search and the part it was made from. A
  // search-only section is not there to go back to without its search.
  const [steps, setSteps] = useState<readonly { text: string; trail: readonly string[]; part?: string }[]>([]);
  // The entry to give focus to after a step: the one it was made from, or the first there.
  const refocus = useRef<{ id?: string; part?: string; key?: boolean } | null>(null);
  // The part being read. A narrow index shows the parts or the pages of one, so there it is also entered.
  const [part, setPart] = useState<{ label?: string; entered: boolean }>({ entered: true });
  // The entry being looked at, and which of its previews.
  const [look, setLook] = useState<{ id?: string; at: number }>({ at: 0 });
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(resting.current), []);
  // Cleared in the render that opens the index, not in an effect after it: the
  // field has focus by then, and the first keys would land on the last search.
  const [openBefore, setOpenBefore] = useState(open);
  if (open !== openBefore) {
    setOpenBefore(open);
    if (open) {
      setText('');
      setTrail(home());
      setSteps([]);
      setPart({ entered: true });
      setLook({ at: 0 });
    }
  }
  const id = useId();
  const corner = useRef<HTMLButtonElement>(null);
  // The dock's way into the menu, where it stands in for the corner.
  const all = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  // Whichever of the index and a landing page is showing: the element that scrolls.
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const setNav = useCallback((element: HTMLElement | null) => {
    nav.current = element;
    setScroller(element);
  }, []);
  const sheet = useRef<HTMLDivElement>(null);
  const indexRef = useRef<HTMLDivElement>(null);

  // Read at call time, so the listeners below keep one identity however the
  // caller writes its callback.
  const latest = useRef({ open, controlled: controlledOpen !== undefined, onOpenChange });
  useEffect(() => {
    latest.current = { open, controlled: controlledOpen !== undefined, onOpenChange };
  });
  const setOpen = useCallback((next: boolean) => {
    if (latest.current.open === next) return;
    if (!latest.current.controlled) setOwnOpen(next);
    latest.current.onOpenChange?.(next);
  }, []);

  // The index stays visible while it slides shut, and focus that went into it
  // then would be lost when it hides, so it is `inert` from the press.
  const wasOpen = useRef(false);
  useEffect(() => {
    sheet.current?.toggleAttribute('inert', open);
    indexRef.current?.toggleAttribute('inert', !open);
    if (open) {
      // On a touch screen the field would raise the keyboard over the index.
      const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      (touch ? corner : field).current?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      // Whichever of the two is showing: a hidden one does not take focus.
      corner.current?.focus({ preventScroll: true });
      if (document.activeElement !== corner.current) all.current?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && latest.current.open) {
        setOpen(false);
        return;
      }
      const command = isApple() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (!shortcut || !command || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      // A dialog open over the shell hides it from assistive technology, and
      // keeps the page until it is closed.
      if (corner.current?.closest('[aria-hidden="true"], [inert]')) return;
      event.preventDefault();
      setOpen(!latest.current.open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen, shortcut]);

  // Back and forward change the page under an open index, so it goes.
  const lastActive = useRef(activeId);
  useEffect(() => {
    if (lastActive.current !== activeId) setOpen(false);
    lastActive.current = activeId;
  }, [activeId, setOpen]);

  const registry = useMemo(() => ({
    put: (key: string, panel: Panel) => setPanels((now) => new Map(now).set(key, panel)),
    remove: (key: string) => setPanels((now) => {
      const next = new Map(now);
      next.delete(key);
      return next;
    }),
  }), []);
  // An action waits for the index to be gone, which a controlled shell decides,
  // so it can move focus into the page or open a dialog over it. This effect
  // comes after the one that takes `inert` off the page.
  const chosenAction = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (open) return;
    const run = chosenAction.current;
    chosenAction.current = null;
    run?.();
  }, [open]);

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const coloured = groups.map((group, index): DrawnGroup & { items: readonly AppShellItem[] } => (
    { ...group, key: group.label, accent: group.accent ?? ACCENTS[index % ACCENTS.length] ?? 'primary' }
  ));
  const here = coloured.find((group) => group.items.some((item) => has(item, activeId)));
  const everything = [...coloured, ...panels.values()].flatMap((group): ShellPanelItem[] => (
    group.items.flatMap((item) => [item, ...innerOf(item).map((one) => one.item)])
  ));
  const active = everything.find((item) => item.id === activeId);
  // The colour of where you are.
  const accent = here?.accent ?? 'primary';
  // The page's own come first: they are about what is being looked at.
  const listed: DrawnGroup[] = [
    ...[...panels].map(([key, panel]) => ({ key, label: panel.label, items: panel.items, accent: panel.accent ?? accent, panel })),
    ...coloured,
  ];
  const matches = searching
    ? listed.flatMap((group) => group.items.flatMap((item): (ShellPanelItem)[] => [
      ...(words.every((word) => finds(word, item, group.label)) ? [item] : []),
      ...innerOf(item).filter((one) => findsInside(words, one, item, group.label)).map((one) => one.item),
    ]))
    : [];
  const matched = new Set(matches.map((item) => item.id));
  // Enter goes to what is called what was typed, before anything that only mentions it.
  const typed = words.join(' ');
  const named = (test: (label: string) => boolean) => matches.find((item) => test(item.label.toLowerCase()));
  const best = named((label) => label === typed) ?? named((label) => label.startsWith(typed)) ?? matches[0];
  // Every listed group stays where it is while searching; what does not match
  // dims. Only a group that was never listed joins in.
  const shown = listed
    .map((group) => (group.searchOnly
      ? { ...group, items: group.items.filter((item) => matched.has(item.id) || innerOf(item).some((one) => matched.has(one.item.id))) }
      : group))
    .filter((group) => group.items.length > 0 || group.panel?.hasContent);
  const reader = useOptionalA11y();
  const a11y = accessibility ? reader : undefined;
  const hasFooter = a11y !== undefined || settings.length + facts.length > 0;

  const foundState = (item: ShellPanelItem) => {
    if (!searching) return undefined;
    if (item.id === best?.id) return 'first' as const;
    return matched.has(item.id) ? ('yes' as const) : ('no' as const);
  };
  const detailOf = (item: ShellPanelItem, more = '') => {
    const content = renderDetail ? renderDetail(item) : show.includes('status') ? item.note : undefined;
    if (content == null || content === false) return null;
    const chip = !renderDetail && item.noteIntent && [styles.chip(), accentFillClass(item.noteIntent)];
    return <span data-slot="app-shell-detail" className={styles.detail({ class: [chip, more] })}>{content}</span>;
  };
  const choose = (id: string) => (event: MouseEvent) => {
    // One that leaves this page as it is: a modified click, a link out to its own tab, an address or a phone number.
    const { target, protocol } = event.currentTarget as HTMLAnchorElement;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || target === '_blank' || /^(mailto|tel):$/.test(protocol)) return;
    if (onNavigate) {
      event.preventDefault();
      onNavigate(id);
    }
    setOpen(false);
  };
  const landing = searching ? undefined : listed
    .flatMap((group) => group.items.flatMap((item) => [item, ...innerOf(item).map((one) => one.item)]).filter(isSection).map((section) => ({ group, section })))
    .find(({ section }) => section.id === inside);
  // The parts of a big section: the one chosen, or the one you are in, or the first.
  const parts = landing ? partsOf(landing.section) : [];
  const mine = parts.find((one) => one.items.some((item) => has(item, activeId)));
  const reading = parts.find((one) => one.label === part.label) ?? mine ?? parts[0];
  const entered = part.entered && (part.label !== undefined || mine !== undefined);

  // The list gets a panel when anything in it has something to show there. A launcher is too narrow for one.
  const lined: readonly ShellPanelItem[] = searching ? matches
    : landing ? [...(landing.section.items ?? []), ...(reading?.items ?? [])]
      : shown.flatMap((group) => group.items);
  const looked = menu === 'index' && lined.some((item) => item.preview)
    ? lined.find((item) => item.id === look.id) ?? (searching ? best : lined.find((item) => item.id === activeId)) ?? lined.find((item) => item.preview)
    : undefined;
  const docked = (dock ?? []).flatMap((wanted) => {
    const at = coloured.find((group) => group.items.some((item) => has(item, wanted)));
    const item = at?.items.flatMap((one): AppShellItem[] => [one as AppShellItem, ...innerOf(one).map((inner) => inner.item)]).find((one) => one.id === wanted);
    return at && item?.href !== undefined ? [{ item: told(item) as AppShellPage, accent: at.accent }] : [];
  });
  const hasDock = docked.length > 0;
  // What needs acting on somewhere the dock does not lead.
  const elsewhere = mostUrgent(coloured
    .flatMap((group) => group.items.flatMap((item): AppShellItem[] => [item as AppShellItem, ...innerOf(item).map((one) => one.item)]))
    .filter((item) => !docked.some((one) => has(one.item, item.id))));
  // Of everything listed and not of what a search has left, so the colour does not move while someone types.
  const urgent = mostUrgent(listed.filter((group) => !group.searchOnly).flatMap((group) => group.items).map((item) => told(item)));
  const styles = shell({ open, accent, menu, docked: hasDock, previewed: looked !== undefined });
  const previews = previewsOf(looked);
  const at = looked?.id === look.id && look.at < previews.length ? look.at : 0;
  const turn = (by: number) => setLook({ id: looked?.id, at: (at + by + previews.length) % previews.length });
  // A preview is mounted only while it can be seen, so what it loads and runs waits for the index to
  // be opened. It stays until the page has slid back over it.
  // The server cannot measure, so it takes it there is room, and an index that starts open is whole at once.
  const room = !useSyncExternalStore(onPreviewRoom, () => previewQuery()?.matches ?? false, () => false);
  const [lingers, setLingers] = useState(open);
  if (open && !lingers) setLingers(true);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setLingers(false), MEDIA_DEFINITIONS.web.motion.considered);
    return () => clearTimeout(timer);
  }, [open]);
  const preview = looked && lingers && room && <Preview item={looked} at={at} onStep={turn} messages={messages} />;
  // With no panel, the lists that have previews are tiles with the previews on them.
  const pictured = (items: readonly ShellPanelItem[]) => looked !== undefined && lingers && !room && items.some((item) => item.preview);
  const watch = (id: string) => {
    const see = () => setLook((now) => (now.id === id ? now : { id, at: 0 }));
    return {
      onFocus: see,
      onMouseEnter: () => {
        clearTimeout(resting.current);
        resting.current = setTimeout(see, REST);
      },
      onMouseLeave: () => clearTimeout(resting.current),
    };
  };

  const stepIn = (section: AppShellSection) => {
    refocus.current = {};
    setSteps([...steps, { text, trail, part: reading?.label }]);
    setTrail(trailTo(listed.flatMap((group) => group.items), section.id));
    setText('');
    setPart({ entered: false });
  };
  const stepOut = () => {
    refocus.current = { id: inside };
    const from = steps.at(-1);
    setSteps(steps.slice(0, -1));
    setTrail(from?.trail ?? trail.slice(0, -1));
    setText(from?.text ?? '');
    setPart({ label: from?.part, entered: true });
  };
  const above = trail.length > 1 && !steps.at(-1)?.text ? everything.find((item) => item.id === trail.at(-2))?.label : undefined;
  const enter = (label: string) => {
    if (isNarrow()) refocus.current = { id: parts.find((one) => one.label === label)?.items[0]?.id };
    setPart({ label, entered: true });
  };

  // Focus follows a step, once what it leads to is there.
  useEffect(() => {
    const to = refocus.current;
    if (!to) return;
    refocus.current = null;
    const focus = (node?: HTMLElement | null, options?: FocusOptions) => (to.key ? focusFromKey(node, options) : node?.focus(options));
    const all = [...(nav.current?.querySelectorAll<HTMLElement>('[data-slot="app-shell-item"], [data-slot="app-shell-part"]') ?? [])];
    if (to.id === undefined && to.part === undefined) focus(all[0] ?? corner.current, { preventScroll: true });
    else focus(all.find((one) => (to.part === undefined ? one.dataset.id === to.id : one.dataset.part === to.part)) ?? field.current);
  });

  // The same keys in every form. Up and down walk a list, from the field and
  // back to it; right goes further in, and left comes back out.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const from = event.target as HTMLElement;
    const key = inlineKey(event);
    // What a narrow index has put away takes no focus.
    const all = (selector: string) => [...(nav.current?.querySelectorAll<HTMLElement>(selector) ?? [])].filter((one) => one.checkVisibility?.() ?? true);
    const entries = all('[data-slot="app-shell-item"]:not([tabindex="-1"])');
    const tabs = all('[data-slot="app-shell-part"]');
    const go = (to?: HTMLElement | null) => {
      event.preventDefault();
      focusFromKey(to);
    };
    // A step that a key takes, where a click takes the same one.
    const byKey = (step: () => void) => {
      step();
      if (refocus.current) refocus.current.key = true;
    };
    if (from === field.current) {
      // In a section, straight to the page you are on. A narrow index may have only its parts to go to.
      const start = landing && entries.find((entry) => entry.getAttribute('aria-current') === 'page');
      if (event.key === 'ArrowDown') go(start ?? entries[0] ?? tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]);
      else if (event.key === 'Enter' && best) {
        event.preventDefault();
        byKey(() => entries.find((entry) => entry.dataset.id === best.id)?.click());
      }
      return;
    }
    const list = tabs.includes(from) ? tabs : entries;
    const index = list.indexOf(from);
    if (index < 0) return;
    const item = everything.find((one) => one.id === from.dataset.id);
    if (from.dataset.tile !== undefined) {
      const to = beside(list, index, key);
      // Among pictures left and right move along a row, and past its start or into a section they do as in a list.
      const along = to?.dataset.tile === 'picture' && to !== from && Math.abs(to.getBoundingClientRect().top - from.getBoundingClientRect().top) <= 1;
      const inAndOut = from.dataset.tile === 'picture'
        && ((key === 'ArrowLeft' && !along) || (key === 'ArrowRight' && item && isSection(item)));
      if (to !== undefined && !inAndOut) {
        go(to ?? field.current);
        return;
      }
    }
    switch (key) {
      case 'ArrowDown': go(list[Math.min(index + 1, list.length - 1)]); break;
      case 'ArrowUp': go(index === 0 ? field.current : list[index - 1]); break;
      case 'Home': go(list[0]); break;
      case 'End': go(list.at(-1)); break;
      case 'ArrowRight':
        event.preventDefault();
        if (list === tabs) {
          // From the data, because a narrow index is not showing the pages yet.
          refocus.current = { id: parts.find((one) => one.label === from.dataset.part)?.items[0]?.id, key: true };
          setPart({ label: from.dataset.part, entered: true });
        } else if (item && isSection(item) && item.id !== inside) byKey(() => from.click());
        else if (room && item && item.id === looked?.id && at < previews.length - 1) turn(1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (room && list === entries && item && item.id === looked?.id && at > 0) turn(-1);
        else if (from.closest('[role="tabpanel"]')) {
          refocus.current = { part: reading?.label, key: true };
          setPart({ label: reading?.label, entered: !isNarrow() });
        } else if (landing) byKey(stepOut);
        break;
      default:
    }
  };

  const landingLabel = landing && (
    <span className={shell({ open, accent: landing.group.accent }).underline()}>{landing.section.label}</span>
  );

  // A page is a link. A section is a button to its landing page, whatever else is showing.
  const renderEntry = (group: DrawnGroup, item: ShellPanelItem, siblings: DrawnGroup['items'], { small = false, via = '', tile = false, picture = false } = {}) => {
    const found = foundState(item);
    const section = isSection(item);
    const shownItem = told(item);
    const size = sizeOf(item);
    const { figure, text: words = [] } = item.live ?? {};
    const filled = tile && (highlight === 'current' ? has(item, activeId) : item.id === urgent?.id);
    const face = shell({ open, found, size, small: small && !picture, pictured: picture, ...(filled ? { filled } : { accent: group.accent }) });
    const content = tile ? (
      <>
        <Picture item={item} className={face.tileIcon()} />
        <span className={face.tileBody()}>
          <span data-shape="label" className={face.tileName({ class: shapeClass('label') })}>{item.label}</span>
          {figure !== undefined && <span className={face.figure()}>{figure}</span>}
          {[words].flat().map((line) => <span key={line} className={face.tileText()}>{line}</span>)}
        </span>
        {/* Only what needs acting on: the rest is in the page, or in `live`. A tile filled for it has said it with its figure. */}
        {shownItem.noteIntent && (
          <span className={filled && highlight === 'urgent' && figure !== undefined ? 'sr-only' : face.tileDetail()}><Count item={shownItem} /></span>
        )}
      </>
    ) : picture ? (
      <>
        {/* One run of text, so what follows the name is after its last word and takes no width from the others. */}
        <span>
          <span data-shape="label" className={face.label({ class: shapeClass('label') })}>
            {nameBreaks(item.label)}
          </span>
          {detailOf(shownItem, 'ms-2')}
          {section && <ArrowRightIcon size="sm" className="ms-2 inline-block align-middle" />}
        </span>
        {via && <span className={styles.via()}>{via}</span>}
        {show.includes('description') && item.description && <span className={styles.description()}>{item.description}</span>}
      </>
    ) : (
      <>
        {/* Beside entries that have an icon or an arrow, one that has none keeps the space, so the columns line up. */}
        {show.includes('icon') && siblings.some((one) => one.icon) && (
          <span aria-hidden="true" className={styles.icon()}>
            {item.icon && <item.icon className="size-full" />}
          </span>
        )}
        <span className={styles.body()}>
          <span data-shape="label" className={styles.label({ class: shapeClass('label') })}>{item.label}</span>
          {via && <span className={styles.via()}>{via}</span>}
          {detailOf(shownItem)}
          {show.includes('description') && item.description && (
            <span className={styles.description()}>{item.description}</span>
          )}
        </span>
        {section && <ArrowRightIcon className={styles.arrow()} />}
        {!section && siblings.some(isSection) && <span className={styles.arrow()} />}
      </>
    );
    const shared = {
      'data-slot': 'app-shell-item',
      'data-id': item.id,
      'data-tile': tile ? size : picture ? 'picture' : undefined,
      'data-filled': filled ? '' : undefined,
      tabIndex: found === 'no' ? -1 : undefined,
      className: tile ? face.tile({ class: filled && FILL[highlight === 'current' ? group.accent : shownItem.noteIntent!] }) : face.entry(),
      ...(looked && watch(item.id)),
    };
    const entry = isAction(item) ? (
      <button
        type="button"
        onClick={() => {
          chosenAction.current = item.onSelect;
          setOpen(false);
        }}
        {...shared}
      >
        {content}
      </button>
    ) : isSection(item) ? (
      <button
        type="button"
        aria-current={has(item, activeId) ? 'true' : undefined}
        onClick={() => stepIn(item)}
        {...shared}
      >
        {content}
      </button>
    ) : (
      <SiteLink href={item.href} current={item.id === activeId} onClick={choose(item.id)} {...shared}>
        {content}
      </SiteLink>
    );
    if (!picture) return entry;
    const [first] = previewsOf(item);
    return (
      <div data-slot="app-shell-picture" className="relative h-full">
        {entry}
        {first
          ? <Fitted className={face.picture()} gap={6}>{first.content}</Fitted>
          : <span aria-hidden="true" className={face.picture()}><Picture item={item} className="size-10" /></span>}
      </div>
    );
  };

  return (
    <PortalTypeSetContext.Provider value={typeSet ?? inheritedTypeSet}>
    <div ref={ref} data-slot="app-shell" {...{ [TYPE_SET_ATTRIBUTE]: typeSet }} data-docked={hasDock ? '' : undefined} className={styles.root({ class: className })} {...props}>
      <button
        ref={corner}
        type="button"
        data-slot="app-shell-corner"
        className={styles.corner()}
        aria-label={active ? messages.cornerOn({ label, page: active.label }) : label}
        aria-expanded={open}
        aria-controls={id}
        aria-keyshortcuts={shortcut ? 'Control+K Meta+K' : undefined}
        title={shortcut ? messages.cornerShortcut({ label }) : label}
        onClick={() => setOpen(!open)}
      >
        {open ? <CloseIcon size="xl" /> : <IndexIcon size="xl" className={here ? styles.mark() : undefined} />}
      </button>

      <div ref={indexRef} id={id} data-slot="app-shell-index" className={styles.index({ class: hasFooter && footer === 'bar' && 'lg:[@media(pointer:fine)]:pb-8' })}>
        <div className={styles.searchRow()}>
          {/* Not `type="search"`: there the first Escape clears the text, and one press should close the index. */}
          <input
            ref={field}
            type="text"
            data-slot="app-shell-search"
            className={styles.search()}
            aria-label={messages.search({ label })}
            placeholder={searchPlaceholder ?? messages.searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            value={text}
            // A search is of everything, so it is shown over the whole index; cleared, you are back where you were.
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        {/* The keys are a convenience over links that all work without them. */}
        {landing ? (
          <div ref={setScroller} data-slot="app-shell-landing" className={styles.landing()}>
            <button type="button" className={styles.out({ class: parts.length > 0 && entered && 'max-sm:hidden' })} onClick={stepOut}>
              <ArrowLeftIcon size="md" />
              {above ?? landing.group.label}
            </button>
            {/* In a narrow index the pages of a part are a step of their own. */}
            {parts.length > 0 && entered && (
              <button
                type="button"
                className={styles.out({ class: 'sm:hidden' })}
                onClick={() => {
                  refocus.current = { part: reading?.label };
                  setPart({ label: reading?.label, entered: false });
                }}
              >
                <ArrowLeftIcon size="md" />
                {landing.section.label}
              </button>
            )}
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys move between the links inside, which take the focus */}
            <nav ref={nav} data-slot="app-shell-nav" aria-label={landing.section.label} onKeyDown={onKeyDown}>
              <h2 className={styles.landingTitle({ class: parts.length > 0 && entered && 'max-sm:hidden' })}>
                {landing.section.href === undefined ? landingLabel : (
                  <SiteLink
                    href={landing.section.href}
                    current={landing.section.id === activeId}
                    data-slot="app-shell-item"
                    className={shell({ open, accent: landing.group.accent }).landingLink()}
                    onClick={choose(landing.section.id)}
                  >
                    {landingLabel}
                    <ArrowRightIcon size="lg" />
                  </SiteLink>
                )}
              </h2>
              <div className={styles.beside({ class: parts.length > 0 && 'mt-4' })}>
                <div className="min-w-0">
                  {landing.section.items && (
                    <ul className={cn(pictured(landing.section.items) ? styles.pictures() : styles.landingList(), parts.length > 0 && ['mb-4', entered && 'max-sm:hidden'])}>
                      {landing.section.items.map((page, _, list) => (
                        <li key={page.id}>{renderEntry(landing.group, page, list, { picture: pictured(list) })}</li>
                      ))}
                    </ul>
                  )}
                  {reading && (
                    <div className={styles.parts()}>
                      <div role="tablist" aria-label={landing.section.label} aria-orientation="vertical" className={cn('min-w-0', entered && 'max-sm:hidden')}>
                        {parts.map((one, index) => (
                          <button
                            key={one.label}
                            type="button"
                            role="tab"
                            id={`${id}-part-${index}`}
                            data-slot="app-shell-part"
                            data-part={one.label}
                            aria-selected={one === reading}
                            aria-controls={`${id}-pages`}
                            tabIndex={one === reading ? undefined : -1}
                            className={shell({ accent: landing.group.accent }).part()}
                            onFocus={() => setPart((now) => ({ ...now, label: one.label }))}
                            onClick={() => enter(one.label)}
                          >
                            {one.label}
                            <span className={styles.partCount()}>{one.items.length}</span>
                          </button>
                        ))}
                      </div>
                      <div
                        role="tabpanel"
                        id={`${id}-pages`}
                        aria-labelledby={`${id}-part-${parts.indexOf(reading)}`}
                        className={cn('min-w-0', !entered && 'max-sm:hidden')}
                      >
                        <p aria-hidden="true" className={styles.partTitle()}>{reading.label}</p>
                        <ul className={pictured(reading.items) ? styles.pictures() : styles.list()}>
                          {reading.items.map((page) => (
                            <li key={page.id}>{renderEntry(landing.group, page, reading.items, { small: true, picture: pictured(reading.items) })}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
                {preview}
              </div>
            </nav>
            {landing.section.overview != null && (
              <div data-slot="app-shell-overview" className={styles.overview()}>
                {typeof landing.section.overview === 'function'
                  ? landing.section.overview(landing.group.accent ?? 'primary')
                  : landing.section.overview}
              </div>
            )}
          </div>
        ) : (
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys move between the links inside, which take the focus
          <nav
            ref={setNav}
            data-slot="app-shell-nav"
            aria-label={label}
            className={styles.nav()}
            onKeyDown={onKeyDown}
          >
            <div className={styles.groups()}>
              {shown.map((group) => (
                <section
                  key={group.key}
                  aria-label={group.label}
                  className={styles.group({ class: group.searchOnly && 'sm:col-span-full' })}
                >
                  <div className={styles.headingRow()}>
                    <h2
                      data-slot="app-shell-group"
                      className={styles.heading({ class: shell({ open, accent: group.accent }).underline() })}
                    >
                      {group.label}
                    </h2>
                  </div>
                  {group.items.length > 0 && <ul className={menu === 'launcher' ? styles.tiles() : pictured(group.items) ? styles.pictures() : styles.list()}>
                    {group.items.map((item) => {
                      const found = searching ? innerOf(item).filter((one) => matched.has(one.item.id)) : [];
                      const inside = found.map((one) => one.item);
                      return (
                        <li key={item.id} className={found.length > 0 ? 'col-span-full min-w-0' : menu === 'launcher' ? SPAN[sizeOf(item)] : 'min-w-0'}>
                          {renderEntry(group, item, group.items, { tile: menu === 'launcher' && found.length === 0, picture: found.length === 0 && pictured(group.items) })}
                          {found.length > 0 && (
                            <ul className={shell({ open, accent: group.accent }).inside({ class: pictured(inside) && styles.pictures() })}>
                              {found.map(({ item: page, via }) => (
                                <li key={page.id}>{renderEntry(group, page, inside, { via: via.join(', '), picture: pictured(inside) })}</li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>}
                  {group.panel?.hasContent && <div ref={group.panel.setHost} className={styles.panel()} />}
                </section>
              ))}
            </div>
            {preview}
          </nav>
        )}
        <MoreBelow scroller={scroller} messages={messages} />
        <p role="status" className={styles.status()}>
          {searching && matches.length === 0 ? messages.nothingMatches({ text: text.trim() }) : ''}
        </p>
        {hasFooter && <FooterCorner settings={settings} facts={facts} a11y={a11y} always={footer === 'corner'} messages={messages} />}
      </div>
      {hasDock && !open && (
        <Dock label={label} pages={docked} elsewhere={elsewhere} activeId={activeId} highlight={highlight} onChoose={choose} onMenu={() => setOpen(true)} menuRef={all} messages={messages} />
      )}
      {hasFooter && footer === 'bar' && <FooterBar settings={settings} facts={facts} a11y={a11y} open={open} messages={messages} />}

      <div ref={sheet} data-slot="app-shell-sheet" className={styles.sheet()}>
        <div aria-hidden="true" className={styles.edge()} />
        <PanelsContext.Provider value={registry}>
          <ShellState open={open} setOpen={setOpen} accent={accent}>{children}</ShellState>
        </PanelsContext.Provider>
      </div>
      {/* The page itself is the way back. The keyboard has Escape and the corner, so this is no tab stop. */}
      {open && (
        <button
          type="button"
          tabIndex={-1}
          data-slot="app-shell-back"
          aria-label={messages.back}
          className={styles.back()}
          onClick={() => setOpen(false)}
        />
      )}
    </div>
    </PortalTypeSetContext.Provider>
  );
}

interface ShellPageContextValue {
  title: string;
  count?: number;
  actions?: ReactNode;
  /** At desktop width the title is in the page's content, so a `ShellPageTitle` there shows it. */
  titleInContent: boolean;
}

const ShellPageContext = createContext<ShellPageContextValue | null>(null);

const page = recipe({
  slots: {
    root: 'h-full print:h-auto print:overflow-visible',
    header: 'z-raised flex h-14 shrink-0 items-center gap-4 border-b strong:border-b-2 border-edge-default strong:border-edge-strong bg-surface-base pe-6 ps-18 print:static print:ps-6 '
      // With a dock there is no corner to leave room for.
      + 'group-data-docked/shell:lg:[@media(hover:hover)]:ps-6',
    title: 'min-w-0 truncate type-heading-3 text-content-primary',
    count: 'ms-2 type-body text-content-muted tabular-nums',
    // One line, scrolled sideways when it does not fit: a second line would cover the page.
    // Its focus ring is drawn inside, because the window's edge would cut it off.
    context: 'flex min-w-0 flex-1 items-center gap-3 self-stretch overflow-x-auto whitespace-nowrap focus-visible:-outline-offset-2! *:shrink-0',
    actions: 'ms-auto flex shrink-0 items-center gap-2',
    body: '',
  },
  variants: {
    chrome: {
      bar: {},
      // Only from `lg`: below it every page has the bar.
      icon: { header: 'lg:h-auto lg:min-h-14 lg:border-b-0! lg:bg-transparent' },
    },
    // The width decides which of the two titles shows, in CSS, so a page
    // rendered on a server has it in the right place before any script runs.
    titleInContent: { true: { header: 'lg:hidden' } },
    layout: {
      flow: { root: 'overflow-y-auto', header: 'sticky top-0', body: 'flex flex-col gap-6 p-6 group-data-docked/shell:lg:[@media(hover:hover)]:pb-12' },
      panes: { root: 'flex flex-col overflow-hidden', body: 'flex min-h-0 flex-1' },
    },
  },
  compoundVariants: [
    {
      chrome: 'icon',
      layout: 'flow',
      class: {
        // The title goes with the page, and the page leaves the icon a margin
        // of its own all the way down. That margin is what nothing scrolls
        // under; without it the icon would cover whatever passed.
        header: 'lg:static lg:ps-20',
        // Large, it is the page's one statement, so it is in capitals (DESIGN.md §7). In a bar it is a label.
        title: 'lg:type-heading-1',
        body: 'lg:ms-14 group-data-docked/shell:lg:[@media(hover:hover)]:ms-0',
      },
    },
    { chrome: 'icon', layout: 'panes', class: { title: 'lg:type-heading-3' } },
  ],
});

export interface ShellPageProps extends Omit<HTMLAttributes<HTMLElement>, 'className' | 'title'> {
  /** The page's name: its `<h1>`, and the `<main>` landmark's accessible name. */
  title: string;
  /** How many things the page is about, beside the title. */
  count?: number;
  /** What can be done to the page as a whole. They scroll away with the title unless the page has a bar. */
  actions?: ReactNode;
  /**
   * What must stay on screen however far the page scrolls: a selection and the
   * button that acts on it, the filter a long list is read through. Passing it
   * is what gives the page a bar; leaving it out leaves the page the icon.
   *
   * Decide it for the page, not from its state. A bar that comes and goes
   * moves everything under it.
   */
  context?: ReactNode;
  /**
   * `flow`, the default, is one column that scrolls as a whole. `panes` fills
   * the window and does not scroll; its parts do.
   */
  layout?: 'flow' | 'panes';
  /**
   * Where the title goes on a page with no bar. `content` hides the header, so
   * a pane can reach the top of the window; put a `ShellPageTitle` at the top
   * of the leftmost one. Everywhere there is a bar, the title is in it. The
   * title and `actions` are then in the document twice, one of them hidden, so
   * give no `id` to anything in `actions`.
   */
  titlePlacement?: 'header' | 'content';
  /** The page. */
  children: ReactNode;
  /** Merged into the `<main>`'s classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'appShell'>;
}

/**
 * One page of an `AppShell`, and its `<main>` landmark.
 *
 * Every page has the same first line, and in it the corner is left for the
 * shell's control. What varies is said by the page: `layout` for how it fills
 * the window, `context` for what it needs kept on screen.
 *
 * @example
 * ```tsx
 * <ShellPage title="Trim" context={<Button size="sm">Trim 3 selected</Button>}>
 *   <DataTable … />
 * </ShellPage>
 * ```
 */
export function ShellPage(
  { ref, title, count, actions, context, layout = 'flow', titlePlacement = 'header', children, className, labels, ...props }: ShellPageProps & RefAttributes<HTMLElement>,
) {
  const messages = useMessages('appShell', appShellMessages, labels);
  const hasContext = context != null && context !== false;
  const chrome = hasContext ? 'bar' : 'icon';
  const titleInContent = titlePlacement === 'content' && !hasContext;
  const styles = page({ chrome, layout, titleInContent });
  const value = useMemo(
    () => ({ title, count, actions, titleInContent }),
    [title, count, actions, titleInContent],
  );
  const strip = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  // On every render, because what the bar holds is the page's and can change.
  useMeasure(() => {
    const box = strip.current;
    if (!box) return;
    const measure = () => setScrolls(box.scrollWidth > box.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(measure);
    for (const one of [box, ...box.children]) watcher.observe(one);
    return () => watcher.disconnect();
  });

  return (
    <ShellPageContext.Provider value={value}>
      <main
        ref={ref}
        aria-label={title}
        data-slot="shell-page"
        data-chrome={chrome}
        data-layout={layout}
        className={styles.root({ class: className })}
        {...props}
      >
        <header data-slot="shell-page-header" className={styles.header()}>
          <h1 className={styles.title()}>
            <span data-shape="title" className={shapeClass('title')}>{title}</span>
            {count !== undefined && <span className={styles.count()}>{count}</span>}
          </h1>
          {hasContext && (
            // Focus is how a keyboard scrolls it, so it is a tab stop only while there is something to scroll.
            <div
              ref={strip}
              data-slot="shell-page-context"
              {...(scrolls && { role: 'region', tabIndex: 0, 'aria-label': messages.contextBar({ title }) })}
              className={styles.context()}
            >
              {context}
            </div>
          )}
          {actions != null && <div data-slot="shell-page-actions" className={styles.actions()}>{actions}</div>}
        </header>
        <div data-slot="shell-page-body" className={styles.body()}>{children}</div>
      </main>
    </ShellPageContext.Provider>
  );
}

export interface ShellPageTitleProps extends Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'> {
  /** Merged into the row's classes. */
  className?: string;
}

/**
 * The title, count and actions of a `ShellPage` with
 * `titlePlacement="content"`, for the top of its leftmost pane. It leaves the
 * corner for the shell's control. Where the page has a bar the title is there
 * already, and this one does not show.
 */
export function ShellPageTitle(
  { ref, className, ...props }: ShellPageTitleProps & RefAttributes<HTMLElement>,
) {
  const context = useContext(ShellPageContext);
  if (!context?.titleInContent) return null;
  const styles = page({ chrome: 'icon', layout: 'panes' });
  return (
    <header ref={ref} data-slot="shell-page-title" className={styles.header({ class: ['max-lg:hidden', className] })} {...props}>
      <h1 className={styles.title()}>
        <span data-shape="title" className={shapeClass('title')}>{context.title}</span>
        {context.count !== undefined && <span className={styles.count()}>{context.count}</span>}
      </h1>
      {context.actions != null && <div data-slot="shell-page-actions" className={styles.actions()}>{context.actions}</div>}
    </header>
  );
}

export interface ShellPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /** The panel's heading: "This order", "On this page". Its entries are found by it too. */
  label: string;
  /**
   * Places to go and things to do, drawn and searched as every other entry is.
   * An `id` must not be one the index already has.
   */
  items?: readonly ShellPanelItem[];
  /** The heading's colour. The current group's, unless it is set. */
  accent?: AppShellAccent;
  /**
   * Anything else, under the entries. It is part of the page: it has the page's
   * context, and is gone with it. It is taken down while a section is stepped
   * into, so keep in the page any state that must outlive that.
   */
  children?: ReactNode;
  /** Merged into the content's classes. */
  className?: string;
}

/**
 * What one page adds to the index of an `AppShell`.
 *
 * Render it anywhere inside the page, or in a feature the page uses. It draws
 * nothing there; while it is mounted, a panel with its heading, entries and
 * content is at the top of the index. The frame is the shell's, so what a page
 * adds looks as though it belongs. Outside a shell it draws nothing at all, so
 * a feature that has one can be used anywhere.
 *
 * @example
 * ```tsx
 * <ShellPage title="Order 2041">
 *   <ShellPanel
 *     label="This order"
 *     items={[
 *       { id: 'proof', label: 'Proof', href: '#proof' },
 *       { id: 'reprint', label: 'Print again', onSelect: reprint },
 *     ]}
 *   />
 *   …
 * </ShellPage>
 * ```
 */
export function ShellPanel(
  { ref, label, items = NO_ITEMS, accent, children, className, ...props }: ShellPanelProps & RefAttributes<HTMLDivElement>,
) {
  const id = useId();
  const panels = useContext(PanelsContext);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hasContent = children != null && children !== false;

  useEffect(() => panels?.put(id, { label, items, accent, hasContent, setHost }), [panels, id, label, items, accent, hasContent]);
  // Apart from the effect above, so a panel that changes keeps its place.
  useEffect(() => () => panels?.remove(id), [panels, id]);

  return host && hasContent
    ? createPortal(<div ref={ref} data-slot="shell-panel" className={cn('min-w-0', className)} {...props}>{children}</div>, host)
    : null;
}
