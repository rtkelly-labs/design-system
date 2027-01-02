import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Treemap } from '../components/Treemap';

const meta: Meta<typeof Treemap> = {
  title: 'Components/Data/Treemap',
  component: Treemap,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'The parts of a whole when there are too many for bars: a box for each, as large as its share. The larger ones are also stronger.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof Treemap>;

const pounds = (value: number) => `£${value.toLocaleString('en-GB')}`;
const packages = ([
  ['react-dom', 132], ['editor', 118], ['charts', 74], ['date-picker', 41], ['markdown', 38], ['search', 33], ['router', 27], ['icons', 24], ['forms', 22], ['dialogs', 18],
  ['tables', 17], ['i18n', 14], ['toasts', 9], ['hotkeys', 7], ['storage', 6], ['analytics', 5], ['flags', 4], ['polyfills', 3], ['uuid', 0.4], ['clsx', 0.3], ['once', 0.2], ['noop', 0.1],
] as const).map(([label, value]) => ({ label, value }));

/** Two services are nearly half of the bill, and they are in different groups. */
export const Default: Story = {
  args: {
    label: 'Cloud bill for May, by service',
    formatValue: pounds,
    items: [
      { label: 'Postgres', value: 8200, group: 'Data' },
      { label: 'Warehouse', value: 3900, group: 'Data' },
      { label: 'Cache', value: 1400, group: 'Data' },
      { label: 'Backups', value: 620, group: 'Data' },
      { label: 'Web servers', value: 7100, group: 'Compute' },
      { label: 'Build machines', value: 2600, group: 'Compute' },
      { label: 'Queues', value: 900, group: 'Compute' },
      { label: 'CDN', value: 2300, group: 'Network' },
      { label: 'Load balancers', value: 1100, group: 'Network' },
      { label: 'DNS', value: 90, group: 'Network' },
    ],
  },
};

/** No groups. The four smallest packages are too small to draw, so they are one box. */
export const ManySmall: Story = {
  args: { label: 'What is in the bundle, by package', formatValue: (value) => `${value} kB`, items: packages },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go to the box beside, whichever group it is in. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('The largest: Postgres, Data: £8,200, 29.1% of all');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{PageDown}');
    await expect(readout).toHaveTextContent('Web servers, Compute: £7,100, 25.2% of all');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(readout).toHaveTextContent('Data');
  },
};

/** Nothing is over zero. */
export const Empty: Story = {
  args: { label: 'Cloud bill for May, by service', items: [] },
};
