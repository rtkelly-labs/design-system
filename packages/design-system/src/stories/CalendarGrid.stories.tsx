import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { CalendarGrid } from '../components/CalendarGrid';
import { DAY } from '../constants/time';

const meta: Meta<typeof CalendarGrid> = {
  title: 'Components/Data/CalendarGrid',
  component: CalendarGrid,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component: 'A number for each day, as weeks across and the days of the week down, so that what comes back every week is a row.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof CalendarGrid>;

/** Deploys go up through the week, and there are few on a Friday and none at the weekend. There are none in the last week of the year. The same each time. */
const deploys = (from: string, count: number) => Array.from({ length: count }, (_, i) => {
  const time = Date.parse(`${from}T00:00:00Z`) + i * DAY;
  const [date, weekday] = [new Date(time).toISOString().slice(0, 10), new Date(time).getUTCDay()];
  const usual = [0, 5, 8, 11, 12, 3, 0][weekday]!;
  return { date, value: date >= '2025-12-22' && date <= '2026-01-02' ? 0 : usual > 0 ? usual + ((i * 7) % 5) - 2 : 0 };
});

/** Ten weeks. Thursday has the most, and nobody deploys at the weekend. */
export const Default: Story = {
  args: { label: 'Deploys each day', days: deploys('2026-03-02', 68) },
};

/** A year. The weeks with no deploys are a gap at the end of December. */
export const AYear: Story = {
  args: { label: 'Deploys each day', days: deploys('2025-05-12', 365) },
};

/** The width of a phone. */
export const WithLittleRoom: Story = {
  args: { ...Default.args },
  decorators: [(Story) => <div style={{ maxWidth: 300 }}><Story /></div>],
};

/** The arrow keys go through the days, and Enter picks one. */
export const Keyboard: Story = {
  args: { label: 'Tickets each day', onDaySelect: fn(), days: [{ date: '2026-05-11', value: 4 }, { date: '2026-05-12', value: 9 }, { date: '2026-05-19', value: 6 }] },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const readout = canvasElement.querySelector('[data-part="readout"]');
    await expect(readout).toHaveTextContent('Highest: Tue, May 12, 2026: 9');
    canvas.getByRole('grid').focus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await expect(readout).toHaveTextContent('Tue, May 19, 2026: 6');
    await expect(args.onDaySelect).toHaveBeenCalledWith('2026-05-19');
  },
};

/** No days. */
export const Empty: Story = {
  args: { label: 'Deploys each day', days: [] },
};
