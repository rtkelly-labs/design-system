import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateRangePicker } from '../components/DateRangePicker';
import type { DateRangePickerProps } from '../components/DateRangePicker';

const meta: Meta<typeof DateRangePicker> = {
  title: 'Components/Actions & Forms/DateRangePicker',
  component: DateRangePicker,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Away',
    names: ['from', 'to'],
    // Fixed, so the picture does not change with the day it is taken.
    today: '2026-03-11',
    locale: 'en-GB',
  },
  render: (args: DateRangePickerProps) => (
    <div className="max-w-md">
      <DateRangePicker {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof DateRangePicker>;

/** Type either day, or press the button and pick both from one calendar. */
export const Default: Story = {
  args: { defaultValue: ['2026-03-16', '2026-03-27'], helperText: 'The first and last days you are not here' },
};

/** `error` is about the pair, and marks both. */
export const WithError: Story = {
  args: { defaultValue: ['2026-03-02', '2026-03-31'], error: 'Twenty days at most' },
};

/** Greyed, and the calendar does not open. */
export const Disabled: Story = {
  args: { defaultValue: ['2026-03-16', '2026-03-20'], disabled: true },
};

/** The calendar open: the ends are filled, and a line runs under the days between. */
export const Open: Story = {
  args: { defaultValue: ['2026-03-16', '2026-03-27'], defaultOpen: true },
  parameters: { docs: { story: { inline: false, iframeHeight: 480 } } },
};
