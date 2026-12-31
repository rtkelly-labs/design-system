'use client';

import { DisplaySettings } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { useWeightSetting } from '@/samples/useWeight';

const nameOf = (path: string) => (path === '/' ? 'All samples' : SAMPLES.find(({ slug }) => path === `/${slug}`)?.title ?? path);

/** The reader's settings as a page. The panels in the menu and on the desktop have the quick ones, and link here. */
export default function Display() {
  const weight = useWeightSetting();
  return (
    <main id="main-content" className="mx-auto max-w-6xl p-6 [[data-barred]_&]:pt-4">
      <h1 className="m-0 mb-6 type-heading-1 text-content-primary [[data-barred]_&]:sr-only">Display</h1>
      <DisplaySettings settings={[weight]} pageName={nameOf} />
    </main>
  );
}
