/** Everything the page shows is in its address: what is drawn, what is held, and what is open. */

import { useMemo, useSyncExternalStore } from 'react';
import { DRAWN } from './drawn.ts';
import type { ComponentName } from './drawn.ts';
import { PATTERNS } from './draw.ts';
import type { Held, Pattern } from './draw.ts';
import { EXAMPLES } from './examples.ts';
import { PROPS } from './props.ts';

export const WIDTHS = [
  { value: 'phone', label: 'Phone', px: 390 },
  { value: 'tablet', label: 'Tablet', px: 820 },
  { value: 'wide', label: 'Wide', px: 1280 },
] as const;
export type Width = (typeof WIDTHS)[number]['value'];

export const VIEWS = [
  { value: 'combinations', label: 'Combinations' },
  { value: 'component', label: 'One component' },
] as const;
export type View = (typeof VIEWS)[number]['value'];

/** The components that have both an example and something to choose. */
export const CHOICES = DRAWN.filter((name) => name in EXAMPLES && Object.keys(PROPS[name]).length > 0);

export interface Address {
  view: View;
  pattern: Pattern;
  seed: number;
  rules: boolean;
  /** Each drawing on both Levels, not only the page's. */
  both: boolean;
  held: Held;
  /** The one drawing being looked at, or `null` for a page of them. */
  open: number | null;
  width: Width;
  component: ComponentName;
  across: string;
  down: string;
  /** Nothing on the page but the drawing: what the page puts in a frame of its own. */
  only: boolean;
}

const among = <T extends string>(choices: readonly { value: T }[], asked: string | null, usual: T): T => choices.find((one) => one.value === asked)?.value ?? usual;
/** The last drawing there is an address for. */
export const MOST = 999_999_999;
const whole = (text: string | null): number | null => (text !== null && /^\d{1,9}$/.test(text) ? Number(text) : null);

export function readAddress(search: string): Address {
  const query = new URLSearchParams(search);
  const component = CHOICES.find((name) => name === query.get('component')) ?? 'Button';
  const props = Object.keys(PROPS[component]);
  const across = props.find((prop) => prop === query.get('across')) ?? props.find((prop) => ['variant', 'appearance', 'accent'].includes(prop)) ?? props[0]!;
  const down = props.find((prop) => prop === query.get('down') && prop !== across) ?? props.find((prop) => prop !== across) ?? across;
  return {
    view: among(VIEWS, query.get('view'), 'combinations'),
    pattern: among(PATTERNS, query.get('pattern'), 'page'),
    seed: whole(query.get('seed')) ?? 1,
    rules: query.get('rules') !== 'off',
    both: query.get('levels') === 'both',
    held: Object.fromEntries(query.getAll('hold').map((one) => [one.slice(0, one.lastIndexOf('=')), one.slice(one.lastIndexOf('=') + 1)])),
    open: whole(query.get('open')),
    width: among(WIDTHS, query.get('width'), 'wide'),
    component,
    across,
    down,
    only: query.get('only') === '1',
  };
}

/** The query for an address, without what is as it would be anyway, and with whatever else was in `search`. */
export function writeAddress(address: Address, search = ''): string {
  const query = new URLSearchParams(search);
  const set = (key: string, value: string | false) => (value === false ? query.delete(key) : query.set(key, value));
  const one = address.view === 'component';
  set('view', one && 'component');
  // Kept while one component is looked at, to come back to.
  set('pattern', address.pattern !== 'page' && address.pattern);
  set('seed', address.seed !== 1 && String(address.seed));
  set('rules', !address.rules && 'off');
  set('levels', address.both && 'both');
  set('open', !one && address.open !== null && String(address.open));
  set('width', !one && address.open !== null && address.width !== 'wide' && address.width);
  set('component', one && address.component);
  set('across', one && address.across);
  set('down', one && address.down);
  set('only', address.only && '1');
  query.delete('hold');
  for (const [key, value] of Object.entries(address.held)) query.append('hold', `${key}=${value}`);
  return query.size > 0 ? `?${query}` : '';
}

/** What changes an address from inside the page, and what a page tells a frame it has changed. */
export const ADDRESS = 'sandbox-address';

function subscribe(onChange: () => void) {
  for (const event of ['popstate', ADDRESS]) window.addEventListener(event, onChange);
  return () => {
    for (const event of ['popstate', ADDRESS]) window.removeEventListener(event, onChange);
  };
}

export function useAddress() {
  const search = useSyncExternalStore(subscribe, () => location.search, () => '');
  const address = useMemo(() => readAddress(search), [search]);
  /** Opening a drawing can be gone back from. Choosing how it looks changes the page you are on. */
  const go = (change: Partial<Address>) => {
    const next = { ...address, ...change };
    const url = `${location.pathname}${writeAddress(next, location.search)}`;
    history[next.open === address.open && next.view === address.view ? 'replaceState' : 'pushState'](null, '', url);
    window.dispatchEvent(new Event(ADDRESS));
  };
  return [address, go] as const;
}
