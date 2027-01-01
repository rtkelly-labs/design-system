import { createContext, useContext, useSyncExternalStore } from 'react';

/**
 * Whether the samples' own site is missing around the page. The docs site sets
 * it, through `SampleHost`: it shows some of these apps on pages of its own.
 */
export const HostedContext = createContext(false);

const never = () => () => {};
const isEmbedded = () => document.documentElement.hasAttribute('data-embed');

/** Whether the page is shown without the samples' site: by `?embed=1`, or by another site. */
export function useEmbedded(): boolean {
  const hosted = useContext(HostedContext);
  const embedded = useSyncExternalStore(never, isEmbedded, () => false);
  return hosted || embedded;
}

/**
 * For a page's title when it is the sample's name: read out, and drawn only by `?embed=1`. Everywhere else the name is
 * above the page already, in the site's bar or the window's.
 */
export const SAID_ABOVE = '[:root:not([data-embed=""])_&]:sr-only';
