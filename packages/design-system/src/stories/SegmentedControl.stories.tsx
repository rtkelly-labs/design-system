import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { SegmentedControl } from '../components/SegmentedControl';

const meta: Meta<typeof SegmentedControl> = {
  title: 'Components/Actions & Forms/SegmentedControl',
  component: SegmentedControl,
  tags: ['autodocs', 'stable', 'tier:molecule'],
  args: {
    label: 'Format',
    value: 'wide',
    choices: [
      { value: 'wide', label: '16:9' },
      { value: 'tall', label: '4:5' },
      { value: 'square', label: '1:1' },
    ],
  },
  render: function Controlled(args) {
    const [value, setValue] = useState(args.value);
    return <SegmentedControl {...args} value={value} onValueChange={setValue} />;
  },
};

export default meta;
type Story = StoryObj<typeof SegmentedControl>;

/** A few ways to look at the same thing. The filled one is current, and the arrow keys move it. */
export const Default: Story = {};

/** The label kept for assistive technology, where the choices already say what they are. */
export const HiddenLabel: Story = { args: { hideLabel: true } };

/** Two choices, the fewest it is for. For plain on and off, use `Switch`. */
export const TwoChoices: Story = {
  args: {
    label: 'Units',
    value: 'metric',
    choices: [{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }],
  },
};
