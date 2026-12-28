/** Links from one app to another, which on the desktop open a window and not a page. */

export interface AppLink {
  app: string;
  /** The one thing in it that is meant, if the link names one. */
  item?: string;
}

/** What `href` is a link to, when that is one of `apps` on this site. */
export function readAppLink(href: string, origin: string, apps: readonly string[]): AppLink | null {
  if (!URL.canParse(href)) return null;
  const url = new URL(href);
  const [app = '', ...deeper] = url.pathname.split('/').filter(Boolean);
  if (url.origin !== origin || deeper.length > 0 || !apps.includes(app)) return null;
  const item = url.searchParams.get('item');
  return item ? { app, item } : { app };
}

/**
 * Calls back instead of following a plain click on a link to an app. A click
 * the app dealt with itself, one for another tab and any other link are left alone.
 */
export function listenForLinks(page: Document, apps: readonly string[], onLink: (link: AppLink) => void): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Not `instanceof`: these are the other page's elements, and so its classes.
    const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!anchor || (anchor.target && anchor.target !== '_self')) return;
    const link = readAppLink(anchor.href, page.location.origin, apps);
    if (!link) return;
    event.preventDefault();
    onLink(link);
  };
  page.addEventListener('click', onClick);
  return () => page.removeEventListener('click', onClick);
}
