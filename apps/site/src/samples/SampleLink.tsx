'use client';

import { forwardRef } from 'react';
import type { LinkComponentProps } from '@rtkelly-labs/design-system';
import { RouterLink } from '@/components/chrome/RouterLink';
import { SAMPLES, sampleHref } from '@/content/samples';

/**
 * The samples link to each other from the root of their own site, as
 * `/inbox/?item=DS-0871`. Here they are under `/examples`.
 */
export const SampleLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(function SampleLink({ href, ...rest }, ref) {
  const slug = /^\/([^/?#]+)/.exec(href)?.[1];
  const sample = SAMPLES.find((one) => one.slug === slug);
  return <RouterLink ref={ref} href={sample ? sampleHref(sample) + href.slice(sample.slug.length + 1) : href} {...rest} />;
});
