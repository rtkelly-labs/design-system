import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChartTooltip } from '../components/ChartTooltip';
import { ThemeProvider } from '../components/ThemeProvider';

const meta: Meta<typeof ChartTooltip> = {
  title: 'Components/Data/ChartTooltip',
  component: ChartTooltip,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof ChartTooltip>;

/** A title and one reading. With no `top` and `left` it sits in the flow, as here. */
export const Primary: Story = {
  args: {
    title: 'HTTP 200',
    accent: 'success',
    children: <span>3,420 requests</span>,
  },
};

/** The same reading on the light level. */
export const SketchTheme: Story = {
  render: (args) => (
    <ThemeProvider defaultLevel="sketch" scoped persist={false} followSystem={false}>
      <ChartTooltip {...args} />
    </ThemeProvider>
  ),
  args: {
    title: 'HTTP 200',
    accent: 'success',
    children: <span>3,420 requests</span>,
  },
};

/** No title, for a chart whose axis already says what is under the pointer. One line for each series. */
export const WithoutTitle: Story = {
  args: {
    accent: 'info',
    children: (
      <>
        <div>p50 12 ms</div>
        <div>p99 48 ms</div>
      </>
    ),
  },
};
