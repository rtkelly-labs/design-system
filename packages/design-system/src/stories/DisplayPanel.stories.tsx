import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor, within } from 'storybook/test';
import { A11yProvider } from '../components/A11yProvider';
import { DisplayPanel } from '../components/A11ySettings';
import type { DisplayPanelProps } from '../components/A11ySettings';
import { Button } from '../components/Button';
import { SiteHeader } from '../components/SiteHeader';
import { ToastProvider } from '../components/Toast';

/** With one setting of the page's own, above the reader's. */
function Page(args: Omit<DisplayPanelProps, 'trigger'>) {
  const [units, setUnits] = useState('metric');
  return (
    <A11yProvider persist={false}>
      <ToastProvider>
        <div className="flex min-h-[40rem] items-start justify-end bg-surface-base p-8">
          <DisplayPanel
            {...args}
            trigger={<Button>Display</Button>}
            settings={[{ label: 'Units', value: units, choices: [{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }], onValueChange: setUnits }]}
          />
        </div>
      </ToastProvider>
    </A11yProvider>
  );
}

const meta: Meta<typeof DisplayPanel> = {
  title: 'Components/Overlays/DisplayPanel',
  component: DisplayPanel,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
  args: { align: 'end' },
  argTypes: {
    trigger: { control: false, description: 'The button that opens it.' },
    align: { control: { type: 'inline-radio' }, options: ['start', 'center', 'end'], description: 'Which edge of the button it lines up with, where it is a popover.' },
    title: { description: "The heading, and the panel's accessible name." },
    side: { control: { type: 'inline-radio' }, options: ['top', 'right', 'bottom', 'left'], description: 'The side of the button it opens on, where it is a popover.' },
    settings: { control: false, description: "Settings of the page's own, above the reader's." },
    children: { control: false, description: 'Anything else, below the settings.' },
    defaultOpen: { description: 'Open on first render.' },
    className: { control: false, description: "Merged into the panel's classes." },
    accessibility: { description: "Whether the reader's own settings are in it." },
  },
  // `persist` off: a preview must not write the page's own settings.
  render: (args) => <Page {...args} />,
};

export default meta;
type Story = StoryObj<typeof DisplayPanel>;

/** Beside its button, and on a phone over the whole page. */
export const Open: Story = { args: { defaultOpen: true } };

/** Where it goes: the end of a header, behind one button. */
export const InAHeader: Story = {
  render: (args) => (
    <A11yProvider persist={false}>
      <SiteHeader brand="Atlas" actions={<DisplayPanel {...args} trigger={<Button>Display</Button>} />} />
    </A11yProvider>
  ),
};

/** With only the page's own setting, for a page whose header has the reader's already. */
export const OnlyYourOwn: Story = { args: { accessibility: false, title: 'Units', defaultOpen: true } };

/** Closed after a change, it offers to put everything back for ten seconds. It needs a `ToastProvider`. */
export const Undo: Story = {
  play: async ({ canvas, userEvent }) => {
    const density = () => document.documentElement.getAttribute('data-a11y-density');
    const before = density();
    await userEvent.click(canvas.getByRole('button', { name: 'Display' }));
    const panel = await screen.findByRole('dialog', { name: 'Display' });
    await userEvent.click(within(panel).getByRole('radio', { name: 'Compact' }));
    await expect(density()).toBe('compact');
    await userEvent.click(within(panel).getByRole('button', { name: /^(Close|Done)$/ }));
    await expect(await screen.findByText('Density changed')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(density()).toBe(before));
  },
};
