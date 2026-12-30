import type { Meta, StoryObj } from '@storybook/react-vite';
import { DatePicker, DateTimePicker } from '../components/DatePicker';
import type { DatePickerProps } from '../components/DatePicker';

/** Saturdays and Sundays, by the day of the week the ISO text names. */
const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

const meta: Meta<typeof DatePicker> = {
  title: 'Components/Actions & Forms/DatePicker',
  component: DatePicker,
  tags: ['autodocs', 'preview'],
  args: {
    label: 'Starts on',
    name: 'start',
    // Fixed, so the picture does not change with the day it is taken.
    today: '2026-03-11',
    locale: 'en-GB',
  },
  render: (args: DatePickerProps) => (
    <div className="max-w-sm">
      <DatePicker {...args} />
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof DatePicker>;

/** Type the day, or open the calendar with the button or Alt and the down arrow. */
export const Default: Story = {
  args: { defaultValue: '2026-03-18', helperText: 'The first day of cover' },
};

/** `min`, `max` and `isDateDisabled` strike through the days that cannot be chosen. Here only working days from today can. */
export const Limited: Story = {
  args: { label: 'Delivery', min: '2026-03-11', max: '2026-04-30', isDateDisabled: isWeekend },
};

/** `error` is the message and the danger edge, as on `Input`. */
export const WithError: Story = {
  args: { defaultValue: '2026-03-14', error: 'We do not deliver at weekends' },
};

/** The calendar open, on the chosen day. */
export const Open: Story = {
  args: { defaultValue: '2026-03-18', defaultOpen: true },
  parameters: { docs: { story: { inline: false, iframeHeight: 460 } } },
};

/** `DateTimePicker` holds a time in the same field. `min` and `max` can hold one too. */
export const WithATime: Story = {
  render: () => (
    <div className="max-w-sm">
      <DateTimePicker label="Goes live" name="live" today="2026-03-11" locale="en-GB" defaultValue="2026-03-18T14:30" helperText="London time" />
    </div>
  ),
};

/** Its calendar stays open once a day is pressed, with the time under it. */
export const WithATimeOpen: Story = {
  render: () => (
    <div className="max-w-sm">
      <DateTimePicker label="Goes live" name="live" today="2026-03-11" locale="en-GB" defaultValue="2026-03-18T14:30" defaultOpen />
    </div>
  ),
  parameters: { docs: { story: { inline: false, iframeHeight: 520 } } },
};
