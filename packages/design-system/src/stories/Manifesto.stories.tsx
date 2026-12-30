import type { Meta, StoryObj } from '@storybook/react-vite';
import designMd from '../../../../DESIGN.md?raw';
import { ManifestoPage, parseManifesto } from './manifesto';
import { TourPage } from './tour';

/**
 * The two pages that show the system: the landing page, in `Manifesto.mdx`, and the tour, in
 * `guides/Tour.mdx`. Each is one story.
 *
 * Stories and not plain JSX in the MDX, because Storybook's decorators wrap *stories*: a docs page
 * with none is one the `Level` toolbar cannot reach. `!dev` keeps them out of the sidebar, where the
 * pages are the entries. The tag sits on the story and is written literally: a meta tag would also hide
 * the docs page, and the static indexer cannot resolve a shared constant.
 */
const meta = {
  title: 'Manifesto',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** `DESIGN.md` §1, with a live specimen under each belief. */
export const Page: Story = { tags: ['!dev'], render: () => <ManifestoPage manifesto={parseManifesto(designMd)} /> };

/** The whole system seen once: the same chapters that open the compendium. */
export const Tour: Story = { tags: ['!dev'], render: () => <TourPage /> };
