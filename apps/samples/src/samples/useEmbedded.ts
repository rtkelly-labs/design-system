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
