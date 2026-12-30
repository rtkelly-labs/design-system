import { useSyncExternalStore } from 'react';

const never = () => () => {};
const isEmbedded = () => document.documentElement.hasAttribute('data-embed');

/** Whether the page was opened with `?embed=1`, which shows a sample without the site. */
export function useEmbedded(): boolean {
  return useSyncExternalStore(never, isEmbedded, () => false);
}
