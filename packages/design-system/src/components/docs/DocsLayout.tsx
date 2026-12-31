'use client';

import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { useOnWiden, useWideViewport } from '../../hooks/useWideViewport';
import { cn } from '../../lib/recipe';
import { Drawer } from '../Drawer';
import { SidebarSectionsContext, type SectionOverrides } from './sidebarSections';
import { useMessages } from '../LocaleProvider';
import { docsLayout as docsLayoutMessages } from '../../messages/en/shell';
import type { Labels } from '../../messages/messages';

interface DocsLayoutOwnProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  /** Rendered above everything, sticky. Normally a `DocsHeader`. */
  header?: ReactNode;
  /** Left rail. Normally a `DocsSidebar`. */
  sidebar?: ReactNode;
  /** Right rail. Normally a `TableOfContents`. Hidden below `xl`. */
  toc?: ReactNode;
  /** The page, in the column between the rails. */
  children: ReactNode;
  /** The drawer's heading, and the name a screen reader announces as it opens. */
  sidebarTitle?: string;
  /** Added to the outermost element. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'docsLayout'>;
}

/** An open drawer holds focus, so whatever opens it has to be able to close it. */
type DocsLayoutDrawer =
  | {
      /**
       * Mobile drawer state. Ignored at `lg` and up, where the rail is always shown;
       * if it is still true when the viewport narrows, the drawer opens then.
       */
      sidebarOpen: boolean;
      /**
       * Called when the drawer should close: Escape, the backdrop, its close
       * buttons, or the viewport widening to `lg`. Following a link is the
       * sidebar's own `onNavigate`. Required with `sidebarOpen`.
       */
      onCloseSidebar: () => void;
    }
  | { sidebarOpen?: false; onCloseSidebar?: () => void };

export type DocsLayoutProps = DocsLayoutOwnProps & DocsLayoutDrawer;

/** Reports when it is on the page, which in a drawer lasts until the panel has slid out. */
function DrawerSidebar({ onPresence, children }: { onPresence: (present: boolean) => void; children: ReactNode }) {
  useEffect(() => {
    onPresence(true);
    return () => onPresence(false);
  }, [onPresence]);
  return children;
}

/**
 * Three-column documentation shell: sidebar, content, contents rail.
 *
 * Below `lg` the rail is hidden and the same sidebar opens in a `Drawer`, which
 * takes focus, keeps it, locks the page behind and gives focus back on close.
 * The rail is empty meanwhile, so an `id` in the sidebar is on the page once. The
 * sections a reader opened or closed in a `DocsSidebar` are kept between the two.
 *
 * A skip link to the content is the first thing a keyboard reaches, before the
 * header.
 */
export const DocsLayout = forwardRef<HTMLDivElement, DocsLayoutProps>(function DocsLayout(
  {
    header,
    sidebar,
    toc,
    children,
    sidebarOpen = false,
    onCloseSidebar,
    sidebarTitle,
    className = '',
    labels,
    ...props
  },
  ref,
) {
  const messages = useMessages('docsLayout', docsLayoutMessages, labels);
  const wide = useWideViewport();
  const drawerOpen = sidebarOpen && !wide;
  const [inDrawer, setInDrawer] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const sections = useState<SectionOverrides>({});

  // Widening past the breakpoint closes the drawer, rather than leaving it to
  // reappear the next time the window narrows.
  useOnWiden(sidebarOpen, () => onCloseSidebar?.());

  // The button that opened the drawer is hidden at this width, so focus follows
  // the sidebar into the rail instead of going back to it.
  useLayoutEffect(() => {
    if (wide && inDrawer) rail.current?.focus({ preventScroll: true });
  }, [wide, inDrawer]);

  return (
    <div ref={ref} {...props} data-slot="docs-layout" className={cn('docs-layout', className)}>
      <a
        href="#docs-content"
        className="docs-skip-link sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:border-2 focus:border-edge-strong focus:bg-surface-base focus:px-4 focus:py-2 focus:type-strong focus:text-content-primary"
      >
        {messages.skip}
      </a>

      {header}

      <div className="docs-layout-body">
        {sidebar && (
          <SidebarSectionsContext.Provider value={sections}>
            <aside ref={rail} tabIndex={-1} className="docs-layout-sidebar max-lg:hidden">
              {drawerOpen || (inDrawer && !wide) ? null : sidebar}
            </aside>
            {/* Not left to slide out at `lg`: the rail has the sidebar back at once. */}
            {!wide && (
              <Drawer
                open={drawerOpen}
                onOpenChange={(next) => { if (!next) onCloseSidebar?.(); }}
                placement="left"
                title={sidebarTitle ?? messages.sidebarTitle}
              >
                <DrawerSidebar onPresence={setInDrawer}>{sidebar}</DrawerSidebar>
              </Drawer>
            )}
          </SidebarSectionsContext.Provider>
        )}

        <main className="docs-layout-main" id="docs-content">
          {children}
        </main>

        {toc && <aside className="docs-layout-toc">{toc}</aside>}
      </div>
    </div>
  );
});
