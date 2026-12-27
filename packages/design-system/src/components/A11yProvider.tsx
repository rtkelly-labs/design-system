'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  A11Y_DEFAULT,
  A11Y_SETTINGS,
  A11Y_STORAGE_KEY,
  CONTRAST_MORE_QUERY,
  a11yAttribute,
  parseA11yState,
  resolveA11yAttribute,
  serialiseA11yState,
} from './a11yInitScript';
import type { A11ySetting, A11yState } from './a11yInitScript';

/** Where the choices are kept. Pass your own to keep them with an account. Both calls are synchronous. */
export interface A11yStorage {
  /** The stored choices, or `undefined` when there are none. */
  read: () => Partial<A11yState> | undefined;
  /** Keep the choices. */
  write: (state: A11yState) => void;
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
};

export interface A11yContextValue {
  /** What the reader has chosen. Not what is applied: `system` stays `system`. */
  state: A11yState;
  /** Choose a value for one setting. It takes effect at once. */
  set: <S extends A11ySetting>(setting: S, value: A11yState[S]) => void;
  /** Back to the standard design and the system's requests. */
  reset: () => void;
}

const A11yContext = createContext<A11yContextValue | undefined>(undefined);

export interface A11yProviderProps {
  children: ReactNode;
  /** Keep the choices between visits. Turn it off for a preview that must not write to the page around it. */
  persist?: boolean;
  /** Keep them somewhere other than this device. Read once, on mount. */
  storage?: A11yStorage;
}

const systemContrastMore = () => typeof window.matchMedia === 'function' && window.matchMedia(CONTRAST_MORE_QUERY).matches;

function apply(state: A11yState): void {
  for (const setting of A11Y_SETTINGS) {
    const value = resolveA11yAttribute(setting, state[setting], systemContrastMore());
    if (value === null) document.documentElement.removeAttribute(a11yAttribute(setting));
    else document.documentElement.setAttribute(a11yAttribute(setting), value);
  }
}

/** The choices, held outside React so that hydration can start from the default and move to what is stored by itself. */
function createChoices(read: () => Partial<A11yState> | undefined) {
  let current: A11yState | undefined;
  const listeners = new Set<() => void>();
  return {
    /** Reads storage the first time it is asked, which is never on the server. */
    get: (): A11yState => (current ??= { ...A11Y_DEFAULT, ...read() }),
    put(next: A11yState) {
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

const onServer = () => A11Y_DEFAULT;

/**
 * Keeps the reader's accessibility settings and puts them on the document.
 *
 * Mount it once, beside `ThemeProvider`, and put `getA11yInitScript()` in the
 * head so the first paint is already right. The settings then appear by
 * themselves in `IndexShell` and `DocsHeader`; anywhere else, place an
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
export function A11yProvider({ children, persist = true, storage = DEVICE }: A11yProviderProps) {
  const [choices] = useState(() => createChoices(() => (persist ? storage.read() : undefined)));
  const state = useSyncExternalStore(choices.subscribe, choices.get, onServer);

  useEffect(() => {
    // What is chosen, not `state`: while hydrating that is still the default, and would undo the init script.
    const sync = () => apply(choices.get());
    sync();
    // The system's request can change under a live page.
    const query = typeof window.matchMedia === 'function' ? window.matchMedia(CONTRAST_MORE_QUERY) : undefined;
    query?.addEventListener?.('change', sync);
    return () => {
      query?.removeEventListener?.('change', sync);
      // The attributes are this component's, so they go when it does.
      A11Y_SETTINGS.forEach((setting) => document.documentElement.removeAttribute(a11yAttribute(setting)));
    };
  }, [choices]);

  const commit = useCallback(
    (next: A11yState) => {
      choices.put(next);
      apply(next);
      if (persist) storage.write(next);
    },
    [choices, persist, storage],
  );

  const value = useMemo<A11yContextValue>(
    () => ({
      state,
      set: (setting, choice) => commit({ ...choices.get(), [setting]: choice }),
      reset: () => commit(A11Y_DEFAULT),
    }),
    [state, choices, commit],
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
