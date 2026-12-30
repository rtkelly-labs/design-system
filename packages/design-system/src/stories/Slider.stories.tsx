import type { Meta, StoryObj } from '@storybook/react-vite';
import { RangeSlider, Slider } from '../components/Slider';
import type { SliderProps } from '../components/Slider';

const meta: Meta<typeof Slider> = {
  title: 'Components/Actions & Forms/Slider',
  component: Slider,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Sample rate',
    name: 'rate',
    defaultValue: 25,
    locale: 'en-GB',
  },
  render: (args: SliderProps) => (
    <div className="max-w-sm">
      <Slider {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof Slider>;

/** The label, the track with its thumb, and the value at the end of the row. */
export const Default: Story = {
  args: {
    helperText: 'The share of requests that keep a trace',
    format: { style: 'unit', unit: 'percent' },
  },
};

/** `error` is the message, the danger edge on the track, and what the thumb is described by. */
export const WithError: Story = {
  args: {
    defaultValue: 90,
    error: 'Above 50% the trace store fills in a day',
    format: { style: 'unit', unit: 'percent' },
  },
};

/** `RangeSlider` has a thumb for each end. Neither passes the other. */
export const Range: Story = {
  render: () => (
    <div className="max-w-sm">
      <RangeSlider
        label="Latency shown"
        name="latency"
        defaultValue={[120, 640]}
        max={1000}
        step={10}
        largeStep={100}
        locale="en-GB"
        format={{ style: 'unit', unit: 'millisecond' }}
      />
    </div>
  ),
};

/** Both ends of the track, a disabled slider, another accent, and one whose value is written elsewhere. */
export const AllStates: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-1 gap-6 sm:grid-cols-2">
      <Slider label="Lowest" defaultValue={0} />
      <Slider label="Highest" defaultValue={100} />
      <Slider label="Disabled" defaultValue={40} disabled />
      <Slider label="Accent" defaultValue={60} accent="tertiary" />
      <Slider label="Volume" defaultValue={70} hideValue helperText="No written value" />
      <RangeSlider label="Hours" defaultValue={[9, 17]} max={24} />
    </div>
  ),
};
