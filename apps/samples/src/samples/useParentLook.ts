'use client';

import { useEffect } from 'react';
import { THEME_ATTRIBUTE, WEIGHT_ATTRIBUTE, isThemeLevel, useTheme } from '@rtkelly-labs/design-system';

/** The root of the page this one is in an iframe of, when that is a page of this site. */
function parentRoot(): HTMLElement | null {
  if (window.parent === window) return null;
  try {
    return window.parent.document.documentElement;
  } catch {
    // Another origin, as a blind trial's panes are. They keep what their address pins.
    return null;
  }
}

/** In a window of the desktop sample, keeps the theme and the weight of the desktop. */
export function useParentLook(): void {
  const { setLevel } = useTheme();
  useEffect(() => {
    const root = parentRoot();
    if (!root) return;
    const follow = () => {
      const level = root.getAttribute(THEME_ATTRIBUTE);
      if (isThemeLevel(level)) {
        // The attribute as well: `ThemeProvider` starts from it, and starts after this.
        document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
        setLevel(level);
      }
      const weight = root.getAttribute(WEIGHT_ATTRIBUTE);
      if (weight) document.documentElement.setAttribute(WEIGHT_ATTRIBUTE, weight);
    };
    follow();
    const observer = new MutationObserver(follow);
    observer.observe(root, { attributeFilter: [THEME_ATTRIBUTE, WEIGHT_ATTRIBUTE] });
    return () => observer.disconnect();
  }, [setLevel]);
}
