'use client';

import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { A11yProvider, ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';

const never = () => () => {};
const pinned = () => new URLSearchParams(location.search).has('level');

/** The level, the reader's accessibility settings and the toast queue: the providers the samples rely on. */
export function Providers({ children }: { children: ReactNode }) {
  // A page whose address says which level to draw keeps it, whatever is picked in another tab.
  const persist = !useSyncExternalStore(never, pinned, () => false);
  return (
    <ThemeProvider defaultLevel="slate" persist={persist}>
      <A11yProvider>
        <ToastProvider>{children}</ToastProvider>
      </A11yProvider>
    </ThemeProvider>
  );
}
