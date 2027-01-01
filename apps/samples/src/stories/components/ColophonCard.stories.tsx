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
    authorName: 'Jo Example',
    authorRole: 'Staff engineer, build tooling',
    bio: 'A made-up author. Jo writes about build pipelines, caches and the tools around them, and maintains the Example Project.',
    sectionMarker: '§',
    links: [
      { label: 'Project', href: 'https://example.com/project', icon: 'code' },
      { label: 'Blog', href: 'https://example.com/blog', icon: 'globe' },
      { label: 'Share', href: 'https://example.com/share', icon: 'share' },
      { label: 'RSS feed', href: 'https://example.com/feed.xml', icon: 'rss' },
    ],
  },
};

/** No links, or an empty `links`, leaves the bio to stand alone. */
export const WithoutLinks: Story = {
  args: { ...Default.args, links: [] },
};

/** Another `sectionMarker`, drawn in the box and as the watermark. A link with no `icon` gets the outward arrow. */
export const OwnMarker: Story = {
  args: {
    ...Default.args,
    sectionMarker: '¶',
    links: [{ label: 'More posts', href: 'https://example.com/blog' }],
  },
};

/** Only the name, which is all the card requires: no role, no bio and no links. */
export const NameOnly: Story = {
  args: { authorName: 'Jo Example' },
};
