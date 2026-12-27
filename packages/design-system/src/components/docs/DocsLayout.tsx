'use client';

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useWideViewport } from '../../hooks/useWideViewport';
import { cn } from '../../lib/recipe';
import { Drawer } from '../Drawer';

export interface DocsLayoutProps {
  /** Rendered above everything, sticky. Normally a `DocsHeader`. */
  header?: ReactNode;
  /** Left rail. Normally a `DocsSidebar`. */
  sidebar?: ReactNode;
  /** Right rail. Normally a `TableOfContents`. Hidden below `xl`. */
  toc?: ReactNode;
  children: ReactNode;
  /** Mobile drawer state. Ignored at `lg` and up, where the rail is always shown. */
  sidebarOpen?: boolean;
  /**
   * Called when the drawer should close: Escape, the backdrop, its close
   * buttons, or the viewport widening to `lg`. Following a link is the
   * sidebar's own `onNavigate`.
   */
  onCloseSidebar?: () => void;
  /** The drawer's heading, and the name a screen reader announces as it opens. */
  sidebarTitle?: string;
  className?: string;
}

/**
 * Three-column documentation shell: sidebar, content, contents rail.
 *
 * Below `lg` the rail is hidden and the same sidebar opens in a `Drawer`, which
 * takes focus, keeps it, locks the page behind and gives focus back on close.
 *
 * A skip link to the content is the first thing a keyboard reaches, before the
 * header.
 */
export function DocsLayout({
  header,
  sidebar,
  toc,
  children,
  sidebarOpen = false,
  onCloseSidebar,
  sidebarTitle = 'Navigation',
  className = '',
}: DocsLayoutProps) {
  const wide = useWideViewport();

  // Widening past the breakpoint closes the drawer, rather than leaving it to
  // reappear the next time the window narrows.
  useEffect(() => {
    if (wide && sidebarOpen) onCloseSidebar?.();
  }, [wide, sidebarOpen, onCloseSidebar]);

  return (
    <div data-slot="docs-layout" className={cn('docs-layout', className)}>
      <a
        href="#docs-content"
        className="docs-skip-link sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:border-2 focus:border-edge-strong focus:bg-surface-base focus:px-4 focus:py-2 focus:font-bold focus:text-content-primary"
      >
        Skip to content
      </a>

      {header}

      <div className="docs-layout-body">
        {sidebar && (
          <>
            <aside className="docs-layout-sidebar max-lg:hidden">{sidebar}</aside>
            <Drawer
              isOpen={sidebarOpen && !wide}
              onClose={() => onCloseSidebar?.()}
              placement="left"
              title={sidebarTitle}
            >
              {sidebar}
            </Drawer>
          </>
        )}

        <main className="docs-layout-main" id="docs-content">
          {children}
        </main>

        {toc && <aside className="docs-layout-toc">{toc}</aside>}
      </div>
    </div>
  );
}
