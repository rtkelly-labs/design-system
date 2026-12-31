/** An address that leaves the site: one with a scheme and a host, or `//host`. */
export const EXTERNAL = /^([a-z][a-z0-9+.-]*:)?\/\//i;

/** Whether a link opens a new tab: one that leaves the site does, unless the caller's `target` says otherwise. */
export function opensNewTab(href: string, target?: string): boolean {
  return (target ?? (EXTERNAL.test(href) ? '_blank' : undefined)) === '_blank';
}
