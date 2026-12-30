import type { Meta, StoryObj } from '@storybook/react-vite';
import { A11yProvider } from '../components/A11yProvider';
import { A11yMenu } from '../components/A11ySettings';
import { SiteHeader } from '../components/SiteHeader';

const meta: Meta<typeof A11yMenu> = {
  title: 'Components/Overlays/A11yMenu',
  component: A11yMenu,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    align: { control: { type: 'inline-radio' }, options: ['start', 'center', 'end'], description: 'Which edge of the button the panel lines up with.' },
    defaultOpen: { description: 'Open on first render.' },
  },
  // `persist` off: a preview must not write the page's own settings.
  render: (args) => (
    <A11yProvider persist={false}>
      <div className="flex min-h-[34rem] items-start justify-end bg-surface-base p-8">
        <A11yMenu {...args} />
      </div>
    </A11yProvider>
  ),
};

export default meta;
type Story = StoryObj<typeof A11yMenu>;

/** The theme and three settings, each taking effect as it is chosen. Try one, and the page behind follows. */
export const Open: Story = { args: { defaultOpen: true } };

/** Closed: one button, for the end of a header. `DocsHeader` and `IndexShell` have the settings already. */
export const Trigger: Story = {};

/** Where it goes: the end of a `SiteHeader`, beside whatever else is there. */
export const InAHeader: Story = {
  render: (args) => (
    <A11yProvider persist={false}>
      <SiteHeader brand="Blog" actions={<A11yMenu {...args} />} />
    </A11yProvider>
  ),
};
