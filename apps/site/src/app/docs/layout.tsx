import type { ReactNode } from 'react';
import { DocsShell } from '@/components/docs/DocsShell';
import { buildIndex, tocByPath } from '@/content/registry';

export default function DocsRootLayout({ children }: { children: ReactNode }) {
  return (
    <DocsShell groups={buildIndex()} tocByPath={tocByPath()}>
      {children}
    </DocsShell>
  );
}
