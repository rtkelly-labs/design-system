'use client';

import type { ReactNode } from 'react';
import { A11yProvider, ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';

/** The level, the reader's accessibility settings and the toast queue: the providers the samples rely on. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider defaultLevel="midnight">
      <A11yProvider>
        <ToastProvider>{children}</ToastProvider>
      </A11yProvider>
    </ThemeProvider>
  );
}
