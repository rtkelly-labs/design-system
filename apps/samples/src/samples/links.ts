/** Links from one app to another, which on the desktop open a window and not a page. */

/** An address without its query or its last slash, which is what tells one app from another. */
const appAt = ({ origin, pathname }: URL) => origin + pathname.replace(/\/+$/, '');

export interface AppLink {
  /** The address of the app, as it was given. */
  app: string;
  /** The one thing in it that is meant, if the link names one. */
  item?: string;
}

/** Which of `apps`, by their addresses, `href` is a link to. */
export function readAppLink(href: string, apps: readonly string[]): AppLink | null {
  if (!URL.canParse(href)) return null;
  const url = new URL(href);
  const app = apps.find((one) => appAt(new URL(one)) === appAt(url));
  const item = url.searchParams.get('item');
  return app ? { app, ...(item && { item }) } : null;
}

/** Whether `to` is a place in the page at `here`: a tab or a heading, which the page goes to by itself. */
export function isInPage(to: string, here: string): boolean {
  const [page, hash] = to.split('#');
  return hash !== undefined && page === here.split('#')[0];
}

/**
 * Calls back instead of following a plain click on a link to an app. A click
 * the page dealt with itself, one for another tab, one to a place in the page
 * and any other link are left alone. `first` hears it before the page does, where a router would follow it.
 */
export function listenForLinks(page: Document, apps: () => readonly string[], onLink: (href: string) => void, first = false): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!anchor || (anchor.target && anchor.target !== '_self') || isInPage(anchor.href, page.URL) || !readAppLink(anchor.href, apps())) return;
    event.preventDefault();
    onLink(anchor.href);
  };
  page.addEventListener('click', onClick, first);
  return () => page.removeEventListener('click', onClick, first);
}
