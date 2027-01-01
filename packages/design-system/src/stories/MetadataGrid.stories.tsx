import type { Meta, StoryObj } from '@storybook/react-vite';
import { MetadataGrid } from '../components/MetadataGrid';

const meta: Meta<typeof MetadataGrid> = {
  title: 'Blog/MetadataGrid',
  component: MetadataGrid,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof MetadataGrid>;

/** A post in a series: its date, reading time, place in the series and tags. */
export const Default: Story = {
  args: {
    published: '16 September 2026',
    readTime: '14 min read',
    series: {
      name: 'Distributed systems: a small log',
      part: 2,
      totalParts: 4,
      href: '#',
    },
    tags: ['storage-engine', 'raft', 'rust', 'concurrency'],
  },
};

/** A post in no series. The column stays, and says so. */
export const Standalone: Story = {
  args: {
    published: '11 August 2026',
    readTime: '6 min read',
    tags: ['css', 'design-systems'],
  },
};

/** `items` replaces the post’s columns with any label and value, linked or not. */
export const CustomColumns: Story = {
  args: {
    items: [
      { label: 'Classification', value: 'Internal specification' },
      { label: 'Target', value: 'Production cluster' },
      { label: 'Operator', value: 'Systems architecture' },
      { label: 'Status', value: 'Active', href: '#' },
    ],
  },
};

/** In a flex row, where nothing gives it a width: it takes the 28rem its four columns need. */
export const InAFlexRow: Story = {
  args: CustomColumns.args,
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      <MetadataGrid {...args} />
    </div>
  ),
};
