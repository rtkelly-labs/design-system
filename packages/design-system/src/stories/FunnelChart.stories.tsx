import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FunnelChart } from '../components/FunnelChart';

const meta: Meta<typeof FunnelChart> = {
  title: 'Components/Data/FunnelChart',
  component: FunnelChart,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'How many are left after each step of one way through, such as signing up, and where the most give up. The light part of a row is who the step before it still had.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof FunnelChart>;

/** Most people leave before they sign up, as they do anywhere. After that, the most are lost at the card. */
export const Default: Story = {
  args: {
    label: 'From a visit to a paid plan, in May',
    steps: [
      { label: 'Visited', value: 18_400 },
      { label: 'Signed up', value: 6_120 },
      { label: 'Made a project', value: 4_870 },
      { label: 'Invited a team', value: 2_210 },
      { label: 'Added a card', value: 690 },
      { label: 'Paid', value: 612 },
    ],
  },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the steps, and each is read out with what is left of the one before and of the first. */
export const Keyboard: Story = {
  args: { ...Default.args },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Most are lost from Invited a team to Added a card: 68.8%');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(readout).toHaveTextContent('Made a project: 4,870, which is 79.6% of the step before and 26.5% of the first');
  },
};

/** Nobody is at the first step. */
export const Empty: Story = {
  args: { label: 'From a visit to a paid plan, in May', steps: [] },
};
