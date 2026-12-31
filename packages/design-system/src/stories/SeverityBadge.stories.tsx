import type { Meta, StoryObj } from '@storybook/react-vite';
import { SeverityBadge } from '../components/SeverityBadge';
import type { AlertSeverity, AlertState, Severity } from '../lib/severity';

const meta: Meta<typeof SeverityBadge> = {
  title: 'Components/Feedback/SeverityBadge',
  component: SeverityBadge,
  tags: ['autodocs', 'preview'],
  args: { severity: 'error' },
  parameters: {
    docs: {
      description: {
        component:
          'A `Badge` coloured by a fixed observability vocabulary — log levels, alert states and alert severities — so "error" is the same colour on every log list, alert table and incident view, and cannot be painted as a success.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof SeverityBadge>;

const row = (words: readonly Severity[]) => (
  <div className="flex flex-wrap gap-2">{words.map((word) => <SeverityBadge key={word} severity={word} />)}</div>
);

/** The six log levels, OpenTelemetry's names. */
export const LogLevels: Story = {
  render: () => row(['trace', 'debug', 'info', 'warn', 'error', 'fatal']),
  parameters: { docs: { description: { story: 'Trace and debug are quiet, info is info, warn is warning, and error and fatal share danger.' } } },
};

/** Alert lifecycle states. */
export const AlertStates: Story = {
  render: () => row(['firing', 'pending', 'acknowledged', 'silenced', 'resolved']),
  parameters: { docs: { description: { story: 'Firing is danger, pending is warning, acknowledged and silenced are quiet, resolved is success.' } } },
};

const STATES: readonly AlertState[] = ['firing', 'pending', 'acknowledged', 'silenced', 'resolved'];
const SEVERITIES: readonly AlertSeverity[] = ['critical', 'warning', 'info'];

/** One badge for how bad an alert is and how live it is. */
export const SeverityWithState: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      {STATES.map((state) => (
        <div key={state} className="flex flex-wrap gap-2">
          {SEVERITIES.map((severity) => <SeverityBadge key={severity} severity={severity} state={state} />)}
        </div>
      ))}
    </div>
  ),
  parameters: { docs: { description: { story: 'The colour is the severity. The badge is filled while firing, has a coloured edge while pending, and is plain once someone has acknowledged it. A bell and a clock tell firing from pending where there is no fill, as for info.' } } },
};

/** Alert severities, with caller text. */
export const Severities: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <SeverityBadge severity="critical">Critical · 2</SeverityBadge>
      <SeverityBadge severity="warning">Warning · 5</SeverityBadge>
      <SeverityBadge severity="info">Info · 12</SeverityBadge>
    </div>
  ),
  parameters: { docs: { description: { story: 'The colour comes from the severity; the text can be the caller’s, here a count.' } } },
};
