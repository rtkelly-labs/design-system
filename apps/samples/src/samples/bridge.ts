/**
 * What an app in a window of the desktop, and the desktop round it, say to each other.
 *
 * They are messages, so an app can be on any site: a page of another origin can
 * be drawn in a window and cannot be read or called. This file has no imports,
 * so that an app elsewhere can take a copy of it.
 */

export type Intent = 'info' | 'success' | 'warning' | 'danger';

export interface Said {
  title: string;
  detail?: string;
  intent: Intent;
}

/** One thing in an app's own menu: a page of it, or something it can do. */
export interface BarItem {
  id: string;
  label: string;
  /** The page it is on. */
  current?: boolean;
}

export type FromApp =
  /** It has started and is listening. Sent again when it is loaded again. */
  | { type: 'ready' }
  /** Somebody followed a link to one of the desktop's apps. */
  | { type: 'open'; href: string }
  /** What it is showing now, by the id a link to it would have. */
  | { type: 'at'; item: string; title: string }
  /** It was asked for something and is not going there, because of work it would lose. */
  | { type: 'refused'; item: string }
  /** It has dealt with what it was asked for. It may have said nothing else, having it open already or not at all. */
  | { type: 'done'; item: string }
  /** Something worth knowing when its window is covered. */
  | ({ type: 'notify' } & Said)
  /** Where files would go in it as it is now, such as "DS-0871", or `null` when it has no use for any. */
  | { type: 'takes'; into: string | null }
  /** Text somebody copied in it, and never a secret, with what it was showing then as `at` has it. */
  | { type: 'copied'; text: string; item?: string; title?: string }
  /** One of the desktop's own keys, pressed in the app. */
  | { type: 'key'; key: string }
  /** What its own bar has, for a desktop that draws it instead: see `bar` below. Sent again when it changes. */
  | { type: 'bar'; title: string; items: BarItem[] }
  /** Files that were dropped on it and that it did nothing with. */
  | { type: 'files'; files: File[] }
  /** The reader chose another theme or weight in it, which is for all of the desktop. */
  | { type: 'look'; theme: string; weight: string };

export type FromDesktop =
  /** The addresses of the desktop's apps. A link to one opens its window. */
  | { type: 'apps'; hrefs: string[] }
  /** The keys that are the desktop's wherever they are pressed. An app sends them on, and does nothing with them itself. */
  | { type: 'keys'; keys: string[] }
  /** The theme and weight to draw in, once it has started and whenever they change. */
  | { type: 'look'; theme: string; weight: string }
  /** Whether the desktop draws the app's bar, as it does where there is room for one. The app then leaves out its own. */
  | { type: 'bar'; drawn: boolean }
  /** Something was chosen from that bar's menu. */
  | { type: 'pick'; id: string }
  /** The one thing to show. An app that does not have it does nothing. */
  | { type: 'item'; item: string }
  /** Files to put where it last said they would go. */
  | { type: 'files'; files: File[] };

const MARK = 'desktop-app';
/** Longer than any title or address here, and short enough that nothing can be flooded. */
const LONGEST = 2000;
/** What somebody copies can be a whole file of code. */
const LONGEST_COPY = 1_000_000;

export const INTENTS: readonly unknown[] = ['info', 'success', 'warning', 'danger'] satisfies Intent[];
const upTo = (value: unknown, longest: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= longest;
const text = (value: unknown): value is string => upTo(value, LONGEST);
/** Somebody's own words, which are cut when they are too long. An id or an address that was cut would be of something else. */
const words = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const cut = (value: string) => value.slice(0, LONGEST);

/** `findIndex` stops at a gap in a list, which `every` passes over. */
const listOf = <T>(value: unknown, is: (one: unknown) => one is T): value is T[] => Array.isArray(value) && value.findIndex((one) => !is(one)) === -1;
const files = (value: unknown): value is File[] => listOf(value, (one) => one instanceof File) && value.length > 0;

const barItem = (one: unknown): one is BarItem => typeof one === 'object' && one !== null && text((one as Fields).id) && text((one as Fields).label);

type Fields = Record<string, unknown>;
/** The parts of a message, when `data` is one of these. A page is sent all sorts, by extensions too. */
const fields = (data: unknown): Fields => (typeof data === 'object' && data !== null && (data as Fields).mark === MARK ? data as Fields : {});

/** What an app said, with nothing in it that was not checked, or `null`. */
export function readFromApp(data: unknown): FromApp | null {
  const { type, href, item, title, detail, intent, into, text: copy, files: given, key, items, theme, weight } = fields(data);
  if (type === 'look') return text(theme) && text(weight) ? { type, theme, weight } : null;
  if (type === 'ready') return { type };
  if (type === 'key') return text(key) ? { type, key } : null;
  if (type === 'open') return text(href) ? { type, href } : null;
  if (type === 'refused' || type === 'done') return text(item) ? { type, item } : null;
  if (type === 'at') return text(item) && words(title) ? { type, item, title: cut(title) } : null;
  if (type === 'copied') return upTo(copy, LONGEST_COPY) ? { type, text: copy, ...(text(item) && words(title) && { item, title: cut(title) }) } : null;
  if (type === 'takes') return into === null || text(into) ? { type, into } : null;
  if (type === 'files') return files(given) ? { type, files: given } : null;
  if (type === 'bar') {
    return words(title) && listOf(items, barItem)
      ? { type, title: cut(title), items: items.map(({ id, label, current }) => ({ id, label, ...(current === true && { current }) })) }
      : null;
  }
  if (type === 'notify' && words(title) && INTENTS.includes(intent)) {
    return { type, title: cut(title), intent: intent as Intent, ...(words(detail) && { detail: cut(detail) }) };
  }
  return null;
}

/** What the desktop said, checked the same way. */
export function readFromDesktop(data: unknown): FromDesktop | null {
  const { type, hrefs, theme, weight, item, files: given, keys, drawn, id } = fields(data);
  if (type === 'apps') return listOf(hrefs, text) ? { type, hrefs } : null;
  if (type === 'keys') return listOf(keys, text) ? { type, keys } : null;
  if (type === 'look') return text(theme) && text(weight) ? { type, theme, weight } : null;
  if (type === 'files') return files(given) ? { type, files: given } : null;
  if (type === 'bar') return typeof drawn === 'boolean' ? { type, drawn } : null;
  if (type === 'pick') return text(id) ? { type, id } : null;
  return type === 'item' && text(item) ? { type, item } : null;
}

/** Sends to one origin and no other, so that what is said is not read by a page that has taken the place of the one meant. */
export const post = (to: Window, origin: string, message: FromApp | FromDesktop) => to.postMessage({ mark: MARK, ...message }, origin);

export interface Desktop {
  tell: (message: FromApp) => void;
  leave: () => void;
}

/** Whose page this one is in a frame of. Firefox has no `ancestorOrigins`, and a frame's referrer is the page round it. */
const outside = () => location.ancestorOrigins?.[0] ?? (document.referrer && new URL(document.referrer).origin);

/**
 * Joins the desktop this page is in a window of, when that is on one of
 * `origins`. `null` anywhere else, such as in a tab of its own.
 */
export function joinDesktop(origins: readonly string[], onMessage: (message: FromDesktop) => void): Desktop | null {
  const origin = window.parent === window ? undefined : outside();
  if (!origin || !origins.includes(origin)) return null;
  const listen = (event: MessageEvent) => {
    if (event.source !== window.parent || event.origin !== origin) return;
    const message = readFromDesktop(event.data);
    if (message) onMessage(message);
  };
  const tell = (message: FromApp) => post(window.parent, origin, message);
  window.addEventListener('message', listen);
  tell({ type: 'ready' });
  return { tell, leave: () => window.removeEventListener('message', listen) };
}
