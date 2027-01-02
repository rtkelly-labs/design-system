import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ItemList, ItemListGroup, ItemListItem } from '../components/ItemList';
import { Link } from '../components/Link';

const onRun = fn();

const run = (name: string) => (
  <Button onClick={() => onRun(name)} aria-label={`Run now: ${name}`}>
    Run now
  </Button>
);

const groups = [
  <ItemListGroup key="failing" title="Failing" count={2}>
    <ItemListItem
      name="estate-risk"
      intent="danger"
      status="Exited with code 1"
      description="Report clones that hold uncommitted or unpushed work."
      facts={['Daily', '5h ago, took 12.6 s']}
      actions={
        <>
          <Button href="#output" aria-label="Open output of estate-risk">Open output</Button>
          {run('estate-risk')}
        </>
      }
    />
    <ItemListItem
      name="prune-caches"
      intent="danger"
      status="Timed out after 20 minutes"
      description="Empty the package caches of anything unused for seven days."
      facts={['Daily', '2d ago, took 20m 0s']}
      actions={run('prune-caches')}
    />
  </ItemListGroup>,
  <ItemListGroup key="passing" title="Passing" count={3}>
    <ItemListItem name="sync" description="Fetch every clone, so later checks see branches that are gone." facts={['Hourly', '7m ago, took 48.0 s']} actions={run('sync')} />
    <ItemListItem name="memory-sample" description="Record the memory in use." facts={['Hourly', '7m ago, took 600 ms']} actions={run('memory-sample')} />
    <ItemListItem name="decisions" facts={['Daily', '5h ago, took 18.0 s']} actions={run('decisions')} />
  </ItemListGroup>,
];

const meta: Meta<typeof ItemList> = {
  title: 'Components/Data/ItemList',
  component: ItemList,
  subcomponents: { ItemListGroup, ItemListItem },
  tags: ['autodocs', 'preview'],
  args: { children: groups },
};

export default meta;
type Story = StoryObj<typeof ItemList>;

/** What needs somebody comes first. Every item takes its columns from the list, so the groups line up. */
export const Grouped: Story = {
  play: async ({ canvas, userEvent }) => {
    onRun.mockClear();
    await expect(canvas.getByRole('list', { name: 'Failing' }).children).toHaveLength(2);
    await userEvent.click(canvas.getByRole('button', { name: 'Run now: prune-caches' }));
    await expect(onRun).toHaveBeenCalledWith('prune-caches');
  },
};

/** The same list in a pane. An item is a block: its name and state lead, and nothing is off the side. */
export const InANarrowPane: Story = {
  render: (args) => (
    <div className="max-w-sm">
      <ItemList {...args} />
    </div>
  ),
};

/** No groups, and named by the heading over it. A name can be a link, and a state can be neither good nor bad. */
export const UnderAHeading: Story = {
  render: () => (
    <section className="max-w-3xl">
      <h2 id="webhooks" className="mt-0 mb-2 type-heading-2 text-content-primary">Webhooks</h2>
      <ItemList aria-labelledby="webhooks">
        <ItemListItem name={<Link href="#billing">https://api.example.test/hooks/billing</Link>} intent="success" status="Enabled" description="invoice.paid, invoice.failed" />
        <ItemListItem name={<Link href="#disputes">https://api.example.test/hooks/disputes</Link>} status="Off" description="charge.dispute.created" />
        <ItemListItem name={<Link href="#refunds">https://api.example.test/hooks/refunds</Link>} intent="warning" status="3 deliveries are late" description="refund.created" facts={[<Badge key="beta">beta</Badge>]} />
      </ItemList>
    </section>
  ),
};
