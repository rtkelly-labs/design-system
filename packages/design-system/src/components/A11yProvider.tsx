'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  A11Y_DEFAULT,
  A11Y_SETTINGS,
  A11Y_STORAGE_KEY,
  A11Y_SYSTEM,
  TOUCH_QUERY,
  a11yAttribute,
  pageKey,
  parseA11yState,
  resolveA11yAttribute,
  serialiseA11yState,
  siteDensityOf,
} from './a11yInitScript';
import type { A11yPageState, A11ySetting, A11ySiteOptions, A11yState } from './a11yInitScript';
import { READER_TEXT_BOOST } from '../theme/media';
import type { ReaderDensity } from '../theme/media';

/** Where the choices are kept. Pass your own to keep them with an account. Both calls are synchronous. */
export interface A11yStorage {
  /** The stored choices, or `undefined` when there are none. */
  read: () => Partial<A11yState> | undefined;
  /** Keep the choices. */
  write: (state: A11yState) => void;
  /** Call `listener` when the choices were changed somewhere else, such as in another tab. Returns how to stop. */
  subscribe?: (listener: () => void) => () => void;
}

/** On this device, under one `localStorage` key, and only what differs from the default. */
const DEVICE: A11yStorage = {
  read() {
    try {
      return parseA11yState(window.localStorage.getItem(A11Y_STORAGE_KEY));
    } catch {
      // Safari in private mode throws on access rather than returning null.
      return undefined;
    }
  },
  write(state) {
    try {
      const kept = serialiseA11yState(state);
      if (kept === null) window.localStorage.removeItem(A11Y_STORAGE_KEY);
      else window.localStorage.setItem(A11Y_STORAGE_KEY, kept);
    } catch {
      // As above. The choice still holds for this visit.
    }
  },
  subscribe(listener) {
    // Heard in every other tab and frame of the site, and never in the one that wrote.
    const heard = ({ key }: StorageEvent) => (key === A11Y_STORAGE_KEY || key === null) && listener();
    window.addEventListener('storage', heard);
    return () => window.removeEventListener('storage', heard);
  },
};

export interface A11yContextValue {
  /** What the reader has chosen. Not what is applied: `system` stays `system`. */
  state: A11yState;
  /** Choose a value for one setting. It takes effect at once. */
  set: <S extends A11ySetting>(setting: S, value: A11yState[S]) => void;
  /** What is chosen for the page at this address alone, which goes before `state`. */
  page: A11yPageState | undefined;
  /** Choose for this page alone. `null` puts it back with the rest of the site. */
  setPage: (choices: A11yPageState | null) => void;
  /** The size of text this page is drawn at. */
  text: A11yState['text'];
  /** The density this page is drawn at, with everything decided. */
  density: ReaderDensity;
  /** Choose everything at once, such as to put back a `state` from before. */
  replace: (state: A11yState) => void;
  /** Back to the standard design and the system's requests, on every page. */
  reset: () => void;
  /** The page that holds every setting, if the site has one. */
  settingsHref?: string;
}

const A11yContext = createContext<A11yContextValue | undefined>(undefined);

export interface A11yProviderProps extends A11ySiteOptions {
  children: ReactNode;
  /** Keep the choices between visits. Turn it off for a preview that must not write to the page around it. */
  persist?: boolean;
  /** Keep them somewhere other than this device. Read once, on mount. */
  storage?: A11yStorage;
  /**
   * The address of the page with {@link DisplaySettings} on it. The panels behind a button then hold what is changed
   * most, the theme, the text and the density, with a link to this page for the rest.
   */
  settingsHref?: string;
}

const matches = (query: string) => typeof window.matchMedia === 'function' && window.matchMedia(query).matches;

/** What the system asks for can change under a live page. */
function onSystemChange(listener: () => void) {
  const queries = typeof window.matchMedia === 'function' ? Object.values(A11Y_SYSTEM).map(({ query }) => window.matchMedia(query)) : [];
  queries.forEach((query) => query.addEventListener?.('change', listener));
  return () => queries.forEach((query) => query.removeEventListener?.('change', listener));
}

const thisPage = () => pageKey(window.location.pathname);

/** An application moves between pages without loading one. Every browser that has `navigation` says so; `popstate` is the rest's. */
function onPageChange(listener: () => void) {
  const { navigation } = window as { navigation?: EventTarget };
  navigation?.addEventListener('currententrychange', listener);
  window.addEventListener('popstate', listener);
  return () => {
    navigation?.removeEventListener('currententrychange', listener);
    window.removeEventListener('popstate', listener);
  };
}

function apply(state: A11yState, site: A11ySiteOptions): void {
  const here: A11yState = { ...state, ...state.pages?.[thisPage()] };
  for (const setting of A11Y_SETTINGS) {
    const value = resolveA11yAttribute(setting, here[setting], matches, siteDensityOf(site, thisPage(), matches(TOUCH_QUERY)));
    if (value === null) document.documentElement.removeAttribute(a11yAttribute(setting));
    else document.documentElement.setAttribute(a11yAttribute(setting), value);
  }
}

/** The choices, held outside React so that hydration can start from the default and move to what is stored by itself. */
function createChoices(kept: A11yStorage | undefined) {
  let current: A11yState | undefined;
  const listeners = new Set<() => void>();
  return {
    /** Reads storage the first time it is asked, which is never on the server. */
    get: (): A11yState => (current ??= { ...A11Y_DEFAULT, ...kept?.read() }),
    put(next: A11yState) {
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Calls `listener` once what was chosen somewhere else is the choice here too. */
    onElsewhere: (listener: () => void) => kept?.subscribe?.(() => {
      current = undefined;
      listeners.forEach((one) => one());
      listener();
    }) ?? (() => {}),
  };
}

const onServer = () => A11Y_DEFAULT;

/**
 * Keeps the reader's accessibility settings and puts them on the document.
 *
 * Mount it once, beside `ThemeProvider`, and put `getA11yInitScript()` in the
 * head so the first paint is already right. The settings then appear by
 * themselves in `AppShell` and `DocsHeader`; anywhere else, place an
 * `A11yMenu` or `A11ySettings`.
 *
 * It is for the whole document and has no `scoped` form: a setting is about the
 * person reading, not about part of a page.
 *
 * @example
 * ```tsx
 * <ThemeProvider>
 *   <A11yProvider>{children}</A11yProvider>
 * </ThemeProvider>
 * ```
 */
export function A11yProvider({ children, density: siteDensity, pageDensity, persist = true, storage = DEVICE, settingsHref }: A11yProviderProps) {
  const [choices] = useState(() => createChoices(persist ? storage : undefined));
  const [pageDensities] = useState(pageDensity);
  const site = useMemo<A11ySiteOptions>(() => ({ density: siteDensity, pageDensity: pageDensities }), [siteDensity, pageDensities]);
  const state = useSyncExternalStore(choices.subscribe, choices.get, onServer);
  const path = useSyncExternalStore(onPageChange, thisPage, () => '');
  const page = state.pages?.[path];
  const density = useSyncExternalStore(
    onSystemChange,
    () => (resolveA11yAttribute('density', (page ?? state).density, matches, siteDensityOf(site, path, matches(TOUCH_QUERY))) ?? 'standard') as ReaderDensity,
    () => siteDensity ?? 'standard',
  );

  useEffect(() => {
    // What is chosen, not `state`: while hydrating that is still the default, and would undo the init script.
    const sync = () => apply(choices.get(), site);
    sync();
    const stops = [onSystemChange(sync), onPageChange(sync), choices.onElsewhere(sync)];
    return () => {
      stops.forEach((stop) => stop());
      // The attributes are this component's, so they go when it does.
      A11Y_SETTINGS.forEach((setting) => document.documentElement.removeAttribute(a11yAttribute(setting)));
    };
  }, [choices, site]);

  const commit = useCallback(
    (next: A11yState) => {
      choices.put(next);
      apply(next, site);
      if (persist) storage.write(next);
    },
    [choices, persist, storage, site],
  );

  const value = useMemo<A11yContextValue>(
    () => ({
      state,
      set: (setting, choice) => commit({ ...choices.get(), [setting]: choice }),
      page,
      text: (page ?? state).text,
      density,
      setPage: (own) => {
        const { pages, ...rest } = choices.get();
        const { [thisPage()]: _, ...others } = pages ?? {};
        commit({ ...rest, pages: own ? { ...others, [thisPage()]: own } : others });
      },
      replace: commit,
      reset: () => commit(A11Y_DEFAULT),
      settingsHref,
    }),
    [state, page, density, choices, commit, settingsHref],
  );

  return <A11yContext.Provider value={value}>{children}</A11yContext.Provider>;
}

/** The reader's settings, or `undefined` with no provider: for chrome that offers them only where they exist. */
export const useOptionalA11y = (): A11yContextValue | undefined => useContext(A11yContext);

/** The reader's settings and how to change them. Throws without an {@link A11yProvider}. */
export function useA11y(): A11yContextValue {
  const context = useContext(A11yContext);
  if (!context) throw new Error('useA11y must be used within an A11yProvider');
  return context;
}

/**
 * How close together the reader has the page, for what a script lays out, such
 * as rows it plans or a drawing's height. Anything on the control scale follows
 * by itself. `standard` with no {@link A11yProvider}, and on the server.
 */
export const useReaderDensity = (): ReaderDensity => useOptionalA11y()?.density ?? 'standard';

/**
 * How many pixels the reader's text size adds to every size of text, with the
 * browser's own text at 16px, for what a script lays out around text it draws.
 * Anything in a `type-*` role or a `text-*` size follows by itself. 0 with no {@link A11yProvider}, and on the server.
 */
export const useReaderTextBoost = (): number => READER_TEXT_BOOST[useOptionalA11y()?.text ?? 'standard'] * 16;
