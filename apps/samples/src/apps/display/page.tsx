'use client';

import { DisplaySettings, cn } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { SAID_ABOVE } from '@/samples/useEmbedded';
import { useWeightSetting } from '@/samples/useWeight';

const nameOf = (path: string) => (path === '/' ? 'All samples' : SAMPLES.find(({ slug }) => path === `/${slug}`)?.title ?? path);

/** The reader's settings as a page. The panels in the menu and on the desktop have the quick ones, and link here. */
export default function Display() {
  const weight = useWeightSetting();
  return (
    <main id="main-content" className="mx-auto max-w-6xl p-6">
      <h1 className={cn('m-0 mb-6 type-heading-1 text-content-primary', SAID_ABOVE)}>Display</h1>
      <DisplaySettings settings={[weight]} pageName={nameOf} />
    </main>
  );
}
