import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { A11yProvider } from '../components/A11yProvider';
import { A11yMenu } from '../components/A11ySettings';
import { DisplaySettings } from '../components/DisplaySettings';
import type { DisplaySettingsProps } from '../components/DisplaySettings';
import { PageHeader } from '../components/PageHeader';
import { SiteHeader } from '../components/SiteHeader';
import type { A11yState } from '../components/a11yInitScript';

const NAMES: Record<string, string> = { '/orders': 'Orders', '/stock/count': 'Stock count' };
const nameOf = (path: string) => NAMES[path] ?? path;

const withChoices = (chosen: Partial<A11yState>) => (args: DisplaySettingsProps) => (
  <A11yProvider storage={{ read: () => chosen, write: () => {} }}>
    <main className="mx-auto grid max-w-6xl gap-8 bg-surface-base p-6">
      <PageHeader title="Display" />
      <DisplaySettings {...args} />
    </main>
  </A11yProvider>
);

const meta: Meta<typeof DisplaySettings> = {
  title: 'Components/Actions & Forms/DisplaySettings',
  component: DisplaySettings,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
  args: { pageName: nameOf },
  argTypes: {
    settings: { control: false, description: 'Settings of your own, first under Appearance.' },
    pageName: { control: false, description: 'What to call a page that has settings of its own, from its path.' },
    className: { control: false, description: "Merged into the root's classes." },
  },
  render: withChoices({}),
};

export default meta;
type Story = StoryObj<typeof DisplaySettings>;

/** The body of a page at an address of its own. Nothing is changed yet, so there is nothing to put back. */
export const Default: Story = {};

/** With choices made: each group can go back to standard by itself. The sample is where to see what a colour set or high contrast does. */
export const Changed: Story = { render: withChoices({ text: 'large', colors: 'red-green', contrast: 'high' }) };

/** Two pages have text and density of their own, which nothing on them has to say. Removing one gives it the site's again. */
export const PagesWithTheirOwn: Story = {
  render: withChoices({ pages: { '/orders': { text: 'standard', density: 'compact' }, '/stock/count': { text: 'large', density: 'roomy' } } }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Remove the settings of Orders' }));
    await expect(canvas.queryByRole('link', { name: 'Orders' })).toBeNull();
    await expect(canvas.getByRole('link', { name: 'Stock count' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Pages with their own settings' })).toHaveFocus();
  },
};

/** With a setting of the site's own, first. */
export const WithYourOwn: Story = {
  render: function WithYourOwn(args) {
    const [units, setUnits] = useState('metric');
    return withChoices({})({
      ...args,
      settings: [{ label: 'Units', value: units, choices: [{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }], onValueChange: setUnits }],
    });
  },
};

/** What a panel is once the site has this page: the quick options, anything else that was changed, and a link here. */
export const QuickOptions: Story = {
  render: () => (
    <A11yProvider settingsHref="/display" storage={{ read: () => ({ contrast: 'high' }), write: () => {} }}>
      <div className="min-h-[36rem] bg-surface-base">
        <SiteHeader brand="Atlas" actions={<A11yMenu defaultOpen />} />
      </div>
    </A11yProvider>
  ),
};
