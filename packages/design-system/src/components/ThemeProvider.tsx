'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

  // After the first paint, so the page's stylesheet has had its chance to load.
  useEffect(checkStylesheet, []);

  // Deliberately not seeded from storage. Server and first client render must
  // agree, so both start at `defaultLevel` and the effect below reconciles.
  // `chosen` is whether the reader picked this level, which is all that is stored:
  // storing one that was only resolved would stop the page following the OS.
  const [{ level, chosen }, setState] = useState({ level: defaultLevel, chosen: false });
  // Nothing is written to the document until the effect below has
  // resolved the level. Otherwise the first pass writes `defaultLevel`, and
  // StrictMode's remount reads that back as if the init script had chosen it,
  // losing the stored level (#395).
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    if (scoped) return;
    const applied = document.documentElement.getAttribute(THEME_ATTRIBUTE);
    // The init script has usually already resolved this before paint; trust it
    // over re-deriving, so the two can never disagree.
    if (isThemeLevel(applied)) {
      setState({ level: applied, chosen: false });
    } else {
      setState({
        level:
          (persist ? readStoredLevel() : undefined) ??
          (followSystem ? readSystemLevel() : undefined) ??
          defaultLevel,
        chosen: false,
      });
    }
    setResolved(true);
  }, [scoped, persist, followSystem, defaultLevel]);

  useEffect(() => {
    if (scoped || !resolved) return;
    document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
    // The class mirrors the attribute for consumers whose own CSS still selects
    // on it. Removing every level first keeps switching idempotent.
    document.documentElement.classList.remove(...THEME_LEVELS);
    document.documentElement.classList.add(level);
    if (!persist || !chosen) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, level);
    } catch {
      // See readStoredLevel.
    }
  }, [level, chosen, persist, scoped, resolved]);

  useEffect(() => {
    if (scoped || !persist) return;
    // The browser sends this to every other document of the site, not to the one that wrote.
    const follow = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      // Read again and not taken from the event, which may be older than the last choice.
      const stored = readStoredLevel();
      // Not `chosen` here, so not written back: two tabs would answer each other.
      if (stored) setState({ level: stored, chosen: false });
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, [scoped, persist]);

  const setLevel = useCallback((next: ThemeLevel) => setState({ level: knownLevel(next, 'setLevel'), chosen: true }), []);
  const cycleLevel = useCallback(() => setState((current) => ({ level: nextLevel(current.level), chosen: true })), []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      level,
      polarity: LEVELS[level].polarity,
      setLevel,
      cycleLevel,
      levels: THEME_LEVELS,
    }),
    [level, setLevel, cycleLevel],
  );

  const content = scoped ? (
    <div data-slot="theme-provider" {...{ [THEME_ATTRIBUTE]: level }} className={className}>
      {children}
    </div>
  ) : (
    children
  );

  return (
    <ThemeContext.Provider value={value}>
      <ScopedLevelContext.Provider value={scoped ? level : undefined}>
        {content}
      </ScopedLevelContext.Provider>
    </ThemeContext.Provider>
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
