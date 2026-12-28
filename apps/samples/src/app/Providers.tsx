'use client';

import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';

const never = () => () => {};
const pinned = () => new URLSearchParams(location.search).has('level');

/** The level and the toast queue: the two providers the samples rely on. */
export function Providers({ children }: { children: ReactNode }) {
  // A page whose address says which level to draw keeps it, whatever is picked in another tab.
  const persist = !useSyncExternalStore(never, pinned, () => false);
  return (
    <ThemeProvider defaultLevel="midnight" persist={persist}>
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}
