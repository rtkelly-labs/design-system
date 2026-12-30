'use client';

import { usePathname } from 'next/navigation';
import { lazy, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { DocsHeader, IndexShell, ShellPanel, SocialIcon, TableOfContents, useIndexShell } from '@rtkelly-labs/design-system';
import type { IndexShellGroup, ShellPanelItem, TocEntry } from '@rtkelly-labs/design-system';
import { isTypingTarget } from '@/components/chrome/Search';
import { CATALOGUE_HREF, REPO_URL, STORYBOOK_URL, isStorybookHref } from '@/lib/links';

// All the drawings are one file, and nobody needs it until the index is open.
const Thumbnail = lazy(async () => ({ default: (await import('@/components/docs/Thumbnail')).Thumbnail }));

/** The index with each component's drawing beside it: the one on its tile, as large as the panel takes. */
const withDrawings = (groups: readonly IndexShellGroup[]): IndexShellGroup[] =>
  groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.id === CATALOGUE_HREF && 'groups' in item
        ? { ...item, groups: item.groups?.map((part) => ({ ...part, items: part.items.map((page) => ({ ...page, preview: <Thumbnail name={page.label} className="h-37.5 w-50" /> })) })) }
        : item,
    ),
  }));

/** The end of an entry's line: how many are in a section, or that it leaves the site. */
function detail(item: ShellPanelItem) {
  if (!('href' in item && item.href) || !(isStorybookHref(item.href) || /^https?:/.test(item.href))) return item.note;
  return (
    <>
      <span aria-hidden="true">↗</span>
      <span className="sr-only">, leaves this site</span>
    </>
  );
}

/**
 * The docs chrome: every page is a sheet over one `IndexShell`, with
 * `DocsHeader` as its bar and `TableOfContents` beside the text where there is
 * room for it. The index is the navigation and the search, so there is no
 * sidebar, and the text has the width. The header has the accessibility settings.
 */
export function DocsShell({
  groups,
  tocByPath,
  children,
}: {
  groups: readonly IndexShellGroup[];
  tocByPath: Record<string, TocEntry[]>;
  children: ReactNode;
}) {
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const drawn = useMemo(() => withDrawings(groups), [groups]);
  return (
    <IndexShell label="Docs index" searchPlaceholder="Find a page…" groups={drawn} activeId={pathname} renderDetail={detail} accessibility={false}>
      <DocsPage pathname={pathname} toc={tocByPath[pathname] ?? []}>
        {children}
      </DocsPage>
    </IndexShell>
  );
}

function DocsPage({ pathname, toc, children }: { pathname: string; toc: TocEntry[]; children: ReactNode }) {
  const shell = useIndexShell();
  const setOpen = shell?.setOpen;
  const scroller = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const sections = useMemo(
    () => toc.filter((s) => s.depth === 2).map((s) => ({ id: `#${s.id}`, label: s.title, href: `#${s.id}` })),
    [toc],
  );

  // `/` opens the index, as it opens search on the rest of the site.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return;
      event.preventDefault();
      setOpen?.(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  // The page scrolls, not the window, so what a browser does for a window is
  // done here: a new page starts at its top, and one gone back to is where it
  // was left. Focus goes to the page, so the keys that scroll scroll it.
  const left = useRef(new Map<string, number>());
  const wentBackTo = useRef<string | null>(null);
  useEffect(() => {
    const onPop = () => {
      wentBackTo.current = window.location.pathname;
    };
    // Captured, because the router draws the page while it handles the event.
    window.addEventListener('popstate', onPop, true);
    return () => window.removeEventListener('popstate', onPop, true);
  }, []);
  const first = useRef(true);
  useLayoutEffect(() => {
    const wentBack = wentBackTo.current === window.location.pathname;
    wentBackTo.current = null;
    const loaded = first.current;
    first.current = false;
    if (window.location.hash && !wentBack) return;
    if (!loaded) scroller.current?.scrollTo({ top: wentBack ? left.current.get(pathname) ?? 0 : 0, behavior: 'instant' });
    if (!loaded || document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div
      ref={scroller}
      data-chrome="bar"
      onScroll={(event) => left.current.set(pathname, event.currentTarget.scrollTop)}
      className="isolate h-full overflow-y-auto print:h-auto print:overflow-visible"
    >
      <DocsHeader
        className="h-14 pl-18!"
        title="Design System"
        titleHref="/"
        nav={[
          { label: 'Docs', href: '/docs', active: !pathname.startsWith('/docs/components') },
          { label: 'Components', href: '/docs/components', active: pathname.startsWith('/docs/components') },
          { label: 'Examples', href: '/examples' },
          { label: 'Storybook', href: STORYBOOK_URL, external: true },
        ]}
        onSearch={() => setOpen?.(true)}
      >
        <SocialIcon name="github" href={REPO_URL} label="GitHub repository" className="size-5" />
      </DocsHeader>
      {sections.length > 0 && <ShellPanel label="On this page" items={sections} />}
      <div className="grid gap-x-12 px-5 pt-6 pb-16 lg:pr-10 lg:pl-18 xl:grid-cols-[minmax(0,72rem)_15rem] print:block print:p-0">
        <main ref={main} id="docs-content" tabIndex={-1} className="min-w-0 outline-none!">
          {children}
        </main>
        {toc.length > 0 && (
          <aside className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] self-start overflow-y-auto xl:block print:hidden">
            <TableOfContents key={pathname} toc={toc} />
          </aside>
        )}
      </div>
    </div>
  );
}
