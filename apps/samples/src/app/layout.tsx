import '@rtkelly-labs/design-system/styles.css';
import '@rtkelly-labs/design-system/mermaid.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SamplesShell } from '@/samples/SamplesShell';
import { Providers } from './Providers';
import { initScript } from './initScript';

export const metadata: Metadata = {
  title: { default: 'Design system samples', template: '%s · Design system samples' },
  description: 'Whole product pages built on @rtkelly-labs/design-system, and a harness for blind side-by-side trials of their variants.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

/**
 * `data-theme="slate"` is the no-JavaScript default; the init script
 * replaces it before first paint, which is why React is told not to warn when
 * the attribute it hydrates differs from the one it rendered.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="slate" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initScript() }} />
      </head>
      <body className="bg-surface-base text-content-primary">
        <Providers>
          <SamplesShell>{children}</SamplesShell>
        </Providers>
      </body>
    </html>
  );
}
