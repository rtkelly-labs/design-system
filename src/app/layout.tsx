import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { getThemeInitScript } from '@rtkelly-labs/design-system';
import { Providers } from './Providers';

export const metadata: Metadata = {
  title: { default: 'Design system samples', template: '%s · Design system samples' },
  description: 'Whole product pages built on @rtkelly-labs/design-system.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

/**
 * `data-theme="midnight"` is the no-JavaScript default; the init script
 * replaces it before first paint, which is why React is told not to warn when
 * the attribute it hydrates differs from the one it rendered.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="midnight" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: getThemeInitScript({ defaultLevel: 'midnight' }) }} />
      </head>
      <body className="bg-surface-base text-content-primary">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
