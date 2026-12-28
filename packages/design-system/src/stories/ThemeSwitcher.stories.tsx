import type { Meta, StoryObj } from '@storybook/react-vite';
import { Palette } from 'lucide-react';
import { Button } from '../components/Button';
import { SiteHeader } from '../components/SiteHeader';
import { ThemeSwitcher } from '../components/ThemeSwitcher';

const meta: Meta<typeof ThemeSwitcher> = {
  title: 'Components/Navigation/ThemeSwitcher',
  component: ThemeSwitcher,
  tags: ['autodocs', 'preview'],
};

export default meta;
type Story = StoryObj<typeof ThemeSwitcher>;

/** One button. Its name says what the theme is now, and the menu marks it. */
export const Default: Story = {
  render: (args) => (
    <div className="flex justify-end p-6">
      <ThemeSwitcher {...args} />
    </div>
  ),
};

/** In a site's header, among its `actions`. */
export const InAHeader: Story = {
  render: (args) => <SiteHeader brand="Relay" actions={<ThemeSwitcher {...args} />} />,
};

/** With a `trigger` of your own, for a settings page that has room for words. */
export const OwnTrigger: Story = {
  args: {
    align: 'start',
    trigger: (
      <Button>
        <Palette aria-hidden="true" className="size-control-glyph" /> Theme
      </Button>
    ),
  },
  render: (args) => (
    <div className="p-6">
      <ThemeSwitcher {...args} />
    </div>
  ),
};
