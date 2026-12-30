import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import DesktopSample from '../apps/desktop/app';
import { SamplePage } from '../samples';
import { SAMPLES } from '../samples/registry';
import { useDesktop } from '../samples/useDesktop';
import { storyPage } from './names';

const sampleOf = (slug: string) => SAMPLES.find((sample) => sample.slug === slug)!;
/** The story of an app, for its window on the desktop. */
const appStory = ({ id }: { id: string }) => new URL(storyPage(sampleOf(id)), location.href).href;

/** A sample as `/<slug>/?embed=1` shows it: the page without the site. */
export function Sample({ slug, title }: { slug: string; title?: string }) {
  // As the site has it: this may be in a window of the Desktop story.
  useDesktop();
  const { fullHeight } = sampleOf(slug);
  return (
    <div className={fullHeight ? 'h-dvh' : 'min-h-screen'}>
      {slug === 'desktop' ? <DesktopSample pageOf={appStory} /> : <SamplePage slug={slug} title={title} />}
    </div>
  );
}

export type SampleMeta = Meta<typeof Sample>;
export type SampleStory = StoryObj<typeof Sample>;
