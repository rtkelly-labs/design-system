import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ColophonCard } from '@umbound/design-system-site-kit';

const meta: Meta<typeof ColophonCard> = {
  title: 'Packages/Site kit/ColophonCard',
  component: ColophonCard,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof ColophonCard>;

/** The end of a post: who wrote it, and where else to find them. */
export const Default: Story = {
  args: {
    authorName: 'Ryan Kelly',
    authorRole: 'Staff engineer, distributed systems and tooling',
    bio: 'I build high-throughput data engines, compiler extensions, and developer tooling. Author of Parquet.SourceGenerator, Parquet.TypeProvider, and Resultful.',
    sectionMarker: '§',
    links: [
      { label: 'GitHub', href: 'https://github.com/rtkelly13', icon: 'code' },
      { label: 'Blog', href: 'https://ryankelly.dev', icon: 'globe' },
      { label: 'Share', href: 'https://twitter.com', icon: 'share' },
      { label: 'RSS feed', href: '/feed.xml', icon: 'rss' },
    ],
  },
};

/** An empty `links` leaves the bio to stand alone. Left out, the card falls back to its sample links. */
export const WithoutLinks: Story = {
  args: { ...Default.args, links: [] },
};

/** Another `sectionMarker`, drawn in the box and as the watermark. A link with no `icon` gets the outward arrow. */
export const OwnMarker: Story = {
  args: {
    ...Default.args,
    sectionMarker: '¶',
    links: [{ label: 'More posts', href: '/posts' }],
  },
};
