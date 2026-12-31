'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  DEFAULT_LEVEL,
  isThemeLevel,
  LEVELS,
  nextLevel,
  SYSTEM_LEVEL,
  THEME_LEVELS,
} from '../theme/levels';
import type { Polarity, ThemeLevel } from '../theme/levels';
import { knownLevel } from '../lib/knownLevel';
import { checkStylesheet } from './stylesheetCheck';
import { THEME_ATTRIBUTE, THEME_STORAGE_KEY } from './themeInitScript';
import { ScopedLevelContext } from './themeScope';

export interface ThemeContextValue {
  level: ThemeLevel;
  /** `LEVELS[level].polarity`, lifted out because call sites ask for it constantly. */
  polarity: Polarity;
  setLevel: (level: ThemeLevel) => void;
  /** Step to the next level on the ladder, wrapping at the end. */
  cycleLevel: () => void;
  /** The ladder, in order — for building pickers without re-listing it. */
  levels: readonly ThemeLevel[];
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export interface ThemeProviderProps {
  children: React.ReactNode;
  /**
   * Level to use before anything persisted is read, and on the server. Must
   * match whatever {@link getThemeInitScript} was given, or the first paint
   * disagrees with the markup. A name this version does not have falls back to
   * {@link DEFAULT_LEVEL}, with a warning in development.
   */
  defaultLevel?: ThemeLevel;
  /**
   * Persist the choice to `localStorage`: a level set with `setLevel` or
   * `cycleLevel`, never one that came from the OS or the page. The
   * provider also follows a choice made in another tab, or in an iframe of the
   * same site, while the page is open. Turn off for a preview surface — a Storybook decorator, an embedded demo — that should not
   * write to the host page's storage.
   */
  persist?: boolean;
  /**
   * Fall back to the OS `prefers-color-scheme` when nothing is persisted. A
   * rung is not named after a media-query state, so the mapping is the
   * explicit {@link SYSTEM_LEVEL} constant rather than an inference.
   */
  followSystem?: boolean;
  /**
   * Theme a subtree instead of the document.
   *
   * The token layer resolves by ordinary CSS inheritance, so a `bright` panel
   * inside a `slate` page works at any depth — this is the React API for it.
   * A scoped provider never touches `documentElement` and never persists.
   */
  scoped?: boolean;
  /** Class applied to the wrapper element when `scoped`. */
  className?: string;
}

function readStoredLevel(): ThemeLevel | undefined {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeLevel(stored) ? stored : undefined;
  } catch {
    // Safari in private mode throws on localStorage access rather than
    // returning null. A theme preference is not worth breaking the render for.
    return undefined;
  }
}

function readSystemLevel(): ThemeLevel | undefined {
  if (typeof window.matchMedia !== 'function') return undefined;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? SYSTEM_LEVEL.dark
    : SYSTEM_LEVEL.light;
}

/** The level the document is on, which the init script has usually set before paint. */
function shownLevel(): ThemeLevel | undefined {
  const shown = document.documentElement.getAttribute(THEME_ATTRIBUTE);
  return isThemeLevel(shown) ? shown : undefined;
}

const listeners = new Set<() => void>();

/** Put the document on a level, and tell every provider that reads it from there. */
function showLevel(level: ThemeLevel) {
  const root = document.documentElement;
  root.setAttribute(THEME_ATTRIBUTE, level);
  // The class mirrors the attribute for consumers whose own CSS still selects
  // on it. Removing every level first keeps switching idempotent.
  root.classList.remove(...THEME_LEVELS);
  root.classList.add(level);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The browser sends this to every other document of the site, not to the one that wrote. */
function followStorage(event: StorageEvent) {
  if (event.key !== THEME_STORAGE_KEY) return;
  // Read again and not taken from the event, which may be older than the last choice.
  const stored = readStoredLevel();
  // Shown and not written back: two tabs would answer each other.
  if (stored) showLevel(stored);
}

function subscribeWithStorage(listener: () => void) {
  const unsubscribe = subscribe(listener);
  // Its own function, so one provider that unmounts does not stop another listening.
  const follow = (event: StorageEvent) => followStorage(event);
  window.addEventListener('storage', follow);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', follow);
  };
}

/** Gives the subtree its level, however that level is held. */
function LevelProvider({ level, setLevel, cycleLevel, scoped, children }: Pick<ThemeContextValue, 'level' | 'setLevel' | 'cycleLevel'> & { scoped: boolean; children: React.ReactNode }) {
  // After the first paint, so the page's stylesheet has had its chance to load.
  useEffect(checkStylesheet, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ level, polarity: LEVELS[level].polarity, setLevel, cycleLevel, levels: THEME_LEVELS }),
    [level, setLevel, cycleLevel],
  );

  return (
    <ThemeContext.Provider value={value}>
      <ScopedLevelContext.Provider value={scoped ? level : undefined}>{children}</ScopedLevelContext.Provider>
    </ThemeContext.Provider>
  );
}

function ScopedThemeProvider({ defaultLevel, className, children }: { defaultLevel: ThemeLevel; className?: string; children: React.ReactNode }) {
  const [level, setOwnLevel] = useState(defaultLevel);
  const setLevel = useCallback((next: ThemeLevel) => setOwnLevel(knownLevel(next, 'setLevel')), []);
  const cycleLevel = useCallback(() => setOwnLevel(nextLevel), []);

  return (
    <LevelProvider level={level} setLevel={setLevel} cycleLevel={cycleLevel} scoped>
      <div data-slot="theme-provider" {...{ [THEME_ATTRIBUTE]: level }} className={className}>
        {children}
      </div>
    </LevelProvider>
  );
}

function DocumentThemeProvider({ defaultLevel, persist, followSystem, children }: { defaultLevel: ThemeLevel; persist: boolean; followSystem: boolean; children: React.ReactNode }) {
  // The document holds the level, and this reads it from there. What the init
  // script resolved is trusted over deriving it again, so the two can never disagree.
  const resolve = useCallback(
    () => shownLevel() ?? (persist ? readStoredLevel() : undefined) ?? (followSystem ? readSystemLevel() : undefined) ?? defaultLevel,
    [persist, followSystem, defaultLevel],
  );
  // The server knows none of that, and the first client render must agree with it.
  const level = useSyncExternalStore(persist ? subscribeWithStorage : subscribe, resolve, () => defaultLevel);

  // Resolved here and not taken from the render: while hydrating, that is still
  // `defaultLevel`, and writing it would lose the stored level (#395).
  useEffect(() => showLevel(resolve()), [resolve]);

  const choose = useCallback(
    (next: ThemeLevel) => {
      showLevel(next);
      if (!persist) return;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // See readStoredLevel.
      }
    },
    [persist],
  );
  const setLevel = useCallback((next: ThemeLevel) => choose(knownLevel(next, 'setLevel')), [choose]);
  const cycleLevel = useCallback(() => choose(nextLevel(resolve())), [choose, resolve]);

  return (
    <LevelProvider level={level} setLevel={setLevel} cycleLevel={cycleLevel} scoped={false}>
      {children}
    </LevelProvider>
  );
}

/**
 * Holds the active Level and applies it — to `documentElement`, or to a
 * wrapper element when `scoped`. Read it with {@link useTheme}.
 *
 * Pair it with {@link getThemeInitScript} in the document head, so the first
 * paint is already on the right Level; this component only takes over after
 * hydration.
 */
export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  defaultLevel: requestedLevel = DEFAULT_LEVEL,
  persist = true,
  followSystem = true,
  scoped = false,
  className,
}) => {
  const defaultLevel = knownLevel(requestedLevel, '<ThemeProvider defaultLevel>');
  return scoped ? (
    <ScopedThemeProvider defaultLevel={defaultLevel} className={className}>
      {children}
    </ScopedThemeProvider>
  ) : (
    <DocumentThemeProvider defaultLevel={defaultLevel} persist={persist} followSystem={followSystem}>
      {children}
    </DocumentThemeProvider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

/**
 * The level, if there is a provider, without throwing when there is not.
 *
 * For components that *adapt* to the level rather than requiring it — a divider
 * whose glyph differs by polarity, say. Those must still render standalone: in
 * a Storybook story with no decorator, an MDX preview, or a consumer that
 * themes with the attribute alone and never mounts a provider.
 */
export const useOptionalTheme = (): ThemeContextValue | undefined =>
  useContext(ThemeContext);
