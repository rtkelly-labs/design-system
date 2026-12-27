'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { DocsHeader, DocsLayout, DocsSidebar, SocialIcon, TableOfContents } from '@rtkelly-labs/design-system';
import type { DocsNavNode, TocEntry } from '@rtkelly-labs/design-system';
import { useSearch } from '@/components/chrome/Search';
import { REPO_URL, STORYBOOK_URL } from '@/lib/links';

/**
 * The docs chrome: `DocsLayout` with `DocsHeader`, `DocsSidebar` and
 * `TableOfContents` from the package, one instance for every docs page.
 *
 * Below `lg` the layout opens the same sidebar in a drawer, and following a link
 * in it closes the drawer. The drawer has a title, so the tree's own label is for
 * the rail.
 */
export function DocsShell({
  nav,
  tocByPath,
  children,
}: {
  nav: DocsNavNode[];
  tocByPath: Record<string, TocEntry[]>;
  children: ReactNode;
}) {
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const search = useSearch();
  const toc = tocByPath[pathname] ?? [];

  return (
    <DocsLayout
      header={
        <DocsHeader
          title="Design System"
          titleHref="/"
          nav={[
            { label: 'Docs', href: '/docs', active: pathname === '/docs' || pathname === '/docs/installation' || pathname.startsWith('/docs/foundations') || pathname.startsWith('/docs/guides') },
            { label: 'Components', href: '/docs/components', active: pathname.startsWith('/docs/components') },
            { label: 'Examples', href: '/examples' },
            { label: 'Storybook', href: STORYBOOK_URL, external: true },
          ]}
          onSearch={search.open}
          onToggleSidebar={() => setDrawerOpen((open) => !open)}
          sidebarOpen={drawerOpen}
        >
          <SocialIcon name="github" href={REPO_URL} label="GitHub repository" className="size-5" />
        </DocsHeader>
      }
      sidebar={
        <DocsSidebar
          nav={nav}
          currentPath={pathname}
          label="Docs"
          onNavigate={() => setDrawerOpen(false)}
          className="max-lg:[&_.docs-sidebar-label]:hidden"
        />
      }
      sidebarOpen={drawerOpen}
      onCloseSidebar={() => setDrawerOpen(false)}
      sidebarTitle="Documentation"
      toc={toc.length ? <TableOfContents key={pathname} toc={toc} /> : undefined}
    >
      {children}
    </DocsLayout>
  );
}
