import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SamplePage } from '../samples';
import { SAMPLES } from '../samples/registry';

/** A sample as `/<slug>/?embed=1` shows it: the page without the site. */
export function Sample({ slug, title }: { slug: string; title?: string }) {
  const { fullHeight } = SAMPLES.find((sample) => sample.slug === slug)!;
  return (
    <div className={fullHeight ? 'h-dvh' : 'min-h-screen'}>
      <SamplePage slug={slug} title={title} />
    </div>
  );
}

export type SampleMeta = Meta<typeof Sample>;
export type SampleStory = StoryObj<typeof Sample>;
