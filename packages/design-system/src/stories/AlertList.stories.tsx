import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import { AlertList, type Alert } from '../components/AlertList';
import { Button } from '../components/Button';
import { EXAMPLE_NOW } from '../constants/examples';
import { MINUTE } from '../constants/time';

const minutes = (count: number) => EXAMPLE_NOW - count * MINUTE;

const mixed: Alert[] = [
  { id: 'a1', name: 'HighErrorRate', state: 'firing', severity: 'critical', since: minutes(12), service: 'checkout-api', summary: '5xx responses above 2% for 5 minutes.', value: '4.2%', threshold: '2%', trend: [0.4, 0.5, 0.6, 1.1, 2.4, 3.1, 3.8, 4.2] },
  { id: 'a2', name: 'LatencyP99High', state: 'firing', severity: 'warning', since: minutes(41), service: 'search', summary: 'p99 latency over budget.', value: '1.8s', threshold: '1.2s', trend: [0.9, 1.0, 1.3, 1.5, 1.4, 1.7, 1.8] },
  { id: 'a3', name: 'DiskAlmostFull', state: 'pending', severity: 'warning', since: minutes(3), service: 'postgres-primary', summary: 'Volume /data at 88%.', value: '88%', threshold: '90%', trend: [80, 82, 83, 85, 86, 88] },
  { id: 'a8', name: 'CardDeclinesHigh', state: 'acknowledged', severity: 'critical', since: minutes(9), service: 'payments', summary: 'On-call is looking at the acquirer.', value: '6.2%', threshold: '5%', trend: [2.1, 2.4, 3.9, 5.2, 6.0, 6.2] },
  { id: 'a4', name: 'CertificateExpiry', state: 'silenced', severity: 'info', since: minutes(180), service: 'edge', summary: 'TLS certificate expires in 12 days.', value: '12d', threshold: '14d' },
  { id: 'a5', name: 'QueueBacklog', state: 'resolved', severity: 'critical', since: minutes(25), service: 'billing-worker', summary: 'Backlog drained after scale-out.', value: '120', threshold: '5000', trend: [7200, 6800, 5100, 3000, 900, 120] },
  { id: 'a6', name: 'PodCrashLooping', state: 'resolved', severity: 'warning', since: minutes(95), service: 'notifications', trend: [4, 5, 3, 1, 0, 0] },
  { id: 'a7', name: 'ReplicaLagHigh', state: 'resolved', severity: 'info', since: minutes(190), service: 'postgres-replica', value: '0.2s', threshold: '5s' },
];

const meta: Meta<typeof AlertList> = {
  title: 'Components/Data/AlertList',
  component: AlertList,
  tags: ['autodocs', 'preview'],
  args: { now: EXAMPLE_NOW },
  parameters: {
    docs: {
      description: {
        component:
          'An alert inbox: firing, pending, acknowledged, silenced, then resolved, critical first within each, with a header of per-state counts that double as filter toggles (`aria-pressed`). Each row carries one badge for severity and state, the rule, service, summary, value against threshold, an optional trend and how long the alert has been in its state at `EXAMPLE_NOW`. Selectable rows are buttons with a roving tab stop — Up/Down/Home/End move, Enter selects — and `renderActions` places row actions beside the button, never inside it.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof AlertList>;

/** Every state at once, with trends. The visual baseline. */
export const Mixed: Story = {
  args: { alerts: mixed },
  parameters: { docs: { description: { story: 'Two firing alerts (one critical), one pending, one acknowledged, one silenced and three resolved, at a fixed `now` so every duration renders the same.' } } },
};

/** Acknowledge and Silence beside each active alert. */
export const WithActions: Story = {
  args: {
    alerts: mixed.filter((alert) => alert.state !== 'resolved'),
    renderActions: (alert) => alert.state === 'firing' || alert.state === 'pending' ? (
      <>
        <Button size="sm" variant="secondary">Ack</Button>
        <Button size="sm">Silence</Button>
      </>
    ) : null,
  },
  parameters: { docs: { description: { story: '`renderActions` returns buttons for firing and pending alerts. They sit in a sibling of the row, so nothing interactive nests.' } } },
};

/** A long rule name among short ones: it wraps, and the actions stay in one place down the list. */
export const LongNameWithActions: Story = {
  args: {
    ...WithActions.args,
    alerts: mixed.slice(0, 3).map((alert, index) => (index === 1 ? { ...alert, name: 'PostgresReplicationSlotLagOverLimit' } : alert)),
  },
  play: async ({ canvas }) => {
    for (const text of ['PostgresReplicationSlotLagOverLimit', '5xx responses above 2% for 5 minutes.']) {
      const label = canvas.getByText(text);
      await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    }
  },
  parameters: { docs: { description: { story: 'Every row gives its text the same least width, so the actions sit beside every row or under every row. A name or a summary too long for the space beside them wraps, so none is cut.' } } },
};

/** No alerts in any state. */
export const AllClear: Story = {
  args: { alerts: [] },
  parameters: { docs: { description: { story: 'All five counts are zero. The empty list shows the all-clear.' } } },
};

/** Two of the five state filters pressed: each takes the accent fill, and its count goes with it. */
export const Filtered: Story = {
  args: { alerts: mixed, defaultStateFilter: ['firing', 'pending'] },
  play: async ({ canvas, userEvent }) => {
    const pending = canvas.getByRole('button', { name: /^pending/ });
    await userEvent.click(pending);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(pending);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await expect(pending).toHaveAttribute('aria-pressed', 'true');
  },
  parameters: { docs: { description: { story: 'Only firing and pending alerts are listed. The counts still cover every alert.' } } },
};

/** The filter on acknowledged: the alerts someone has already taken. */
export const Acknowledged: Story = {
  args: { alerts: mixed },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^acknowledged/ }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1);
    await expect(canvas.getByText('CardDeclinesHigh')).toBeVisible();
    await expect(canvas.getByText('acknowledged for 9m')).toBeVisible();
  },
  parameters: { docs: { description: { story: 'An acknowledged alert is still wrong, but someone has it. Its badge loses the fill and the edge and keeps the colour of its severity.' } } },
};

/** Info alerts, which have no fill: the bell and the clock tell firing from pending. */
export const InfoFiringAndPending: Story = {
  args: {
    alerts: [
      { id: 'i1', name: 'BackupRunningLong', state: 'firing', severity: 'info', since: minutes(18), service: 'postgres', summary: 'Nightly backup past its usual hour.', value: '78m', threshold: '60m' },
      { id: 'i2', name: 'ConnectionPoolBusy', state: 'pending', severity: 'info', since: minutes(3), service: 'postgres', summary: 'Pool at 83% of 50.', value: '83%', threshold: '80%' },
    ],
  },
  parameters: { docs: { description: { story: 'Both have a coloured edge. A firing one is coloured throughout with a bell; a pending one has only its severity in colour, with a clock.' } } },
};

/** A filter with no matching alerts. */
export const NoMatches: Story = {
  args: { alerts: mixed.filter((alert) => alert.state === 'resolved'), defaultStateFilter: ['firing'] },
  parameters: { docs: { description: { story: 'Only resolved alerts remain. The firing filter has no matches. Clear the toggle to see the resolved alerts.' } } },
};

function SelectableList() {
  const [selected, setSelected] = useState<string | null>('a2');
  const alert = mixed.find((entry) => entry.id === selected);
  return (
    <div className="flex flex-col gap-3">
      <AlertList alerts={mixed} now={EXAMPLE_NOW} selectedId={selected} onSelectedChange={setSelected} />
      <p className="font-mono text-sm text-content-secondary">Selected: {alert ? alert.name : 'none'}</p>
    </div>
  );
}

/** Rows as a keyboard-navigable list of buttons, selection controlled. */
export const Selectable: Story = {
  render: () => <SelectableList />,
  parameters: { docs: { description: { story: 'Controlled selection. Tab into the list, move with Up/Down/Home/End and press Enter; the selected row takes the primary accent edge.' } } },
};
