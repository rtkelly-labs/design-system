import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SankeyChart } from '../components/SankeyChart';

const meta: Meta<typeof SankeyChart> = {
  title: 'Components/Data/SankeyChart',
  component: SankeyChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'Where something goes, in bands as wide as how much of it there is: visitors from page to page, or money from budget to budget. It is for the shape of the whole, and each number is read out.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof SankeyChart>;

/** Search brings the most people, and most of those who read the docs leave from there. */
export const Default: Story = {
  args: {
    label: 'Where visitors went, in May',
    flows: [
      { from: 'Search', to: 'Docs', value: 5200 },
      { from: 'Search', to: 'Home', value: 2400 },
      { from: 'Newsletter', to: 'Blog', value: 1500 },
      { from: 'Newsletter', to: 'Home', value: 700 },
      { from: 'Links', to: 'Blog', value: 1900 },
      { from: 'Links', to: 'Docs', value: 800 },
      { from: 'Docs', to: 'Pricing', value: 1400 },
      { from: 'Home', to: 'Pricing', value: 1700 },
      { from: 'Blog', to: 'Pricing', value: 300 },
      { from: 'Docs', to: 'Left', value: 4600 },
      { from: 'Home', to: 'Left', value: 1400 },
      { from: 'Blog', to: 'Left', value: 3100 },
      { from: 'Pricing', to: 'Signed up', value: 1250 },
      { from: 'Pricing', to: 'Left', value: 2150 },
    ],
  },
};

/** One way through is in the accent, and the rest is there to compare it with. */
export const Following: Story = {
  args: { ...Default.args, emphasis: ['Pricing'] },
};

/** Two steps: what each team’s budget is spent on. */
export const TwoSteps: Story = {
  args: {
    label: 'Cloud budget, by team and by what it is spent on',
    formatValue: (value) => `£${value}k`,
    flows: [
      { from: 'Platform engineering', to: 'Compute', value: 64 },
      { from: 'Platform engineering', to: 'Network', value: 21 },
      { from: 'Data', to: 'Warehouse', value: 58 },
      { from: 'Data', to: 'Compute', value: 17 },
      { from: 'Product', to: 'Compute', value: 33 },
      { from: 'Product', to: 'Storage', value: 12 },
      { from: 'Data', to: 'Storage', value: 19 },
    ],
  },
};

/** Some refunds go back to where they came from. There is no place to draw that, so the chart says how many are left out. */
export const WithALoop: Story = {
  args: {
    label: 'Orders by state, this week',
    flows: [
      { from: 'Placed', to: 'Paid', value: 940 },
      { from: 'Placed', to: 'Cancelled', value: 130 },
      { from: 'Paid', to: 'Sent', value: 870 },
      { from: 'Paid', to: 'Refunded', value: 70 },
      { from: 'Refunded', to: 'Placed', value: 12 },
    ],
  },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** Right goes to where the most goes, and Left to where the most came from. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('The largest: Search to Docs: 5,200, which is 68.4% of Search');
    canvas.getByRole('grid').focus();
    await expect(readout).toHaveTextContent('Search: 7,600. To Docs 5,200, Home 2,400.');
    await userEvent.keyboard('{ArrowRight}');
    await expect(readout).toHaveTextContent('Docs: 6,000. From Search 5,200, Links 800. To Left 4,600, Pricing 1,400.');
  },
};

/** Nothing flows. */
export const Empty: Story = {
  args: { label: 'Where visitors went, in May', flows: [] },
};
