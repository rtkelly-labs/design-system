import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { A11yProvider } from '../components/A11yProvider';
import { A11ySettings } from '../components/A11ySettings';
import { BarChart } from '../components/BarChart';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { Inline } from '../components/Inline';
import { LatencyHistogram } from '../components/LatencyHistogram';
import { Input } from '../components/Input';
import { Slider } from '../components/Slider';
import { Switch } from '../components/Switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';
import type { A11yState } from '../components/a11yInitScript';

const withChoices = (chosen: Partial<A11yState>) => () => (
  <A11yProvider storage={{ read: () => chosen, write: () => {} }}>
    <div className="max-w-lg bg-surface-base p-6">
      <A11ySettings />
    </div>
  </A11yProvider>
);

const meta: Meta<typeof A11ySettings> = {
  title: 'Components/Actions & Forms/A11ySettings',
  component: A11ySettings,
  tags: ['autodocs', 'stable'],
  render: withChoices({}),
};

export default meta;
type Story = StoryObj<typeof A11ySettings>;

/** As every reader finds it: the standard design, with the system's own requests followed. */
export const Default: Story = {};

/** With something chosen, the button that goes back to standard is live. */
export const Changed: Story = { render: withChoices({ colors: 'red-green', contrast: 'high' }) };

/** What the colour setting is for. With no colour, keywords are bold and types italic; try the other sets on the same lines. */
export const OnCode: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ colors: 'none' }), write: () => {} }}>
      <div className="grid max-w-lg grid-cols-[minmax(0,1fr)] gap-6 bg-surface-base p-6">
        <pre className="m-0 overflow-x-auto border-2 border-edge-default bg-code-ground p-4 font-mono text-sm text-content-primary">
          <span className="text-syntax-keyword">export function</span> <span className="text-syntax-function">greet</span>
          (name: <span className="text-syntax-type">string</span>) {'{'}
          {'\n  '}
          <span className="text-syntax-keyword">return</span> <span className="text-syntax-string">{"'Hello, '"}</span> + name;
          {'\n}'}
        </pre>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
};

/** What the text setting is for. All text grows by the same few pixels, a chart's labels with it, and the space and the heights stay. */
export const LargerText: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ text: 'larger' }), write: () => {} }}>
      <div className="grid max-w-lg grid-cols-[minmax(0,1fr)] gap-4 bg-surface-base p-6">
        <p data-testid="heading" className="m-0 type-heading-2 text-content-primary">Requests</p>
        <p data-testid="note" className="m-0 type-note text-content-secondary">Per minute, over the last day.</p>
        <BarChart responsive height={180} data={[{ label: 'London', value: 45 }, { label: 'Dublin', value: 90 }, { label: 'Paris', value: 30 }]} />
        <LatencyHistogram samples={[20, 30, 40, 40, 50, 60, 90, 400]} title="Latency" />
        <Inline><Button>Deploy</Button><Button variant="quiet">Schedule</Button></Inline>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const text = canvas.getByRole('radiogroup', { name: 'Text' });
    const size = (id: string) => parseFloat(getComputedStyle(canvas.getByTestId(id)).fontSize);
    const at = async (choice: string) => {
      await userEvent.click(within(text).getByRole('radio', { name: choice }));
      const labels = [...canvasElement.querySelectorAll<SVGSVGElement>('svg[data-slot=barchart], svg[role=grid]')].map((svg) =>
        Math.round(parseFloat(getComputedStyle(svg.querySelector('text')!).fontSize) * (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width)));
      return [size('heading'), size('note'), ...labels, canvas.getByRole('button', { name: 'Deploy' }).offsetHeight];
    };
    const [heading, note, bars, latency, height] = (await at('Standard')) as [number, number, number, number, number];
    await expect(await at('Large')).toEqual([heading + 2, note + 2, bars + 2, latency + 2, height]);
    await expect(await at('Larger')).toEqual([heading + 4, note + 4, bars + 4, latency + 4, height]);
  },
};

/** What the density setting is for. The same row at each choice: a control takes the height of the step below or above its own, and keeps its type. */
export const Density: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ density: 'roomy' }), write: () => {} }}>
      <div className="grid max-w-lg gap-4 bg-surface-base p-6">
        <Input label="Service" defaultValue="checkout-api" />
        <Inline><Button>Deploy</Button><Button variant="quiet">Schedule</Button></Inline>
        <Inline controlSize="sm"><Button>Roll back</Button><Button variant="quiet">Compare</Button></Inline>
        <Inline controlSize="xs"><Button>Logs</Button><Button variant="quiet">Copy link</Button></Inline>
        <Table label="Deploys" density="compact">
          <TableHeader>
            <TableRow><TableHead>Service</TableHead><TableHead>Status</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            <TableRow><TableCell>checkout-api</TableCell><TableCell>Live</TableCell></TableRow>
            <TableRow><TableCell>billing-worker</TableCell><TableCell>Queued</TableCell></TableRow>
          </TableBody>
        </Table>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
  play: async ({ canvas, userEvent }) => {
    const height = (name: string) => canvas.getByRole('button', { name }).offsetHeight;
    const density = canvas.getByRole('radiogroup', { name: 'Density' });
    const at = async (choice: string) => {
      await userEvent.click(within(density).getByRole('radio', { name: choice }));
      return [height('Deploy'), height('Roll back'), height('Logs')];
    };
    await expect(await at('Standard')).toEqual([40, 32, 28]);
    await expect(await at('Compact')).toEqual([32, 28, 28]);
    await expect(await at('Roomy')).toEqual([48, 40, 32]);
  },
};

/** What the target setting is for. Buttons and fields are 44px high at every size. A checkbox and a switch look the same, and the 44px around them takes the press. */
export const LargeTargets: Story = {
  render: () => (
    <A11yProvider storage={{ read: () => ({ targets: 'large' }), write: () => {} }}>
      <div className="grid max-w-lg gap-4 bg-surface-base p-6">
        <Input label="Service" size="sm" defaultValue="checkout-api" />
        <Slider label="Sample rate" defaultValue={25} />
        <div>
          <Checkbox label="Page the owner" defaultChecked />
          <Checkbox label="Post to the channel" />
          <Switch label="Retry failed deploys" defaultChecked />
        </div>
        <Inline>
          <Button size="xs">Save</Button>
          <Button size="xs" variant="quiet">Cancel</Button>
        </Inline>
        <A11ySettings />
      </div>
    </A11yProvider>
  ),
};
