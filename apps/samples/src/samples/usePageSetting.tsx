'use client';

import { createContext, useContext, useEffect } from 'react';
import type { IndexShellSetting } from '@rtkelly-labs/design-system';

/** Set by `SamplesShell`. */
export const PageSettingContext = createContext<(setting: IndexShellSetting | null) => void>(() => {});

/**
 * Puts one setting of the page's own beside Theme and Weight, in the footer of
 * the site's index, while the page is open. Memoise it.
 *
 * It is for something the reader sets and leaves. The index is the site's, so
 * what a page is made of (its files, its filters) stays on the page.
 */
export function usePageSetting(setting: IndexShellSetting) {
  const set = useContext(PageSettingContext);
  useEffect(() => {
    set(setting);
    return () => set(null);
  }, [set, setting]);
}
