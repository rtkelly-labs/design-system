'use client';

import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { A11yProvider, ThemeProvider, ToastProvider, isThemeLevel } from '@rtkelly-labs/design-system';
import { PAGE_DENSITY } from './pageDensity';

const never = () => () => {};
/** Only by a level there is, as the head script has it. */
const pinned = () => isThemeLevel(new URLSearchParams(location.search).get('level'));

/** The level, the reader's accessibility settings and the toast queue: the providers the samples rely on. */
export function Providers({ children }: { children: ReactNode }) {
  // A page whose address says which level to draw keeps it, whatever is picked in another tab.
  const persist = !useSyncExternalStore(never, pinned, () => false);
  return (
    <ThemeProvider defaultLevel="slate" persist={persist}>
      <A11yProvider settingsHref="/display/" pageDensity={PAGE_DENSITY}>
        <ToastProvider>{children}</ToastProvider>
      </A11yProvider>
    </ThemeProvider>
  );
}
