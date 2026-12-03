'use client';

import type { ReactNode } from 'react';
import { ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';

/** The level and the toast queue: the two providers the samples rely on. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider defaultLevel="midnight">
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}
