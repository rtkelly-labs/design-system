import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { NerdIcon } from '../components/NerdIcon';
import { Select } from '../components/Select';
import { Toolbar } from '../components/Toolbar';

const meta: Meta<typeof Toolbar> = {
  title: 'Foundations/Toolbar',
  component: Toolbar,
  tags: ['autodocs', 'experimental', 'tier:molecule'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof Toolbar>;

const PEOPLE = [
  { value: 'all', label: 'Everyone' },
  { value: 'rk', label: 'RK' },
];

/**
 * A filter row with its actions: the filters lead, the actions trail, the whole
 * row on one step and one centre line. The kanban sample's header, written once
 * at the container instead of per control.
 */
export const Default: Story = {
  render: () => (
    <Toolbar
      label="Board"
      controlSize="sm"
      actions={
        <>
          <Button>Clear filter</Button>
          <Button variant="primary" bracketed>
            New card
          </Button>
        </>
      }
    >
      <div className="w-56">
        <Input aria-label="Filter" type="search" placeholder="id or title" />
      </div>
      <div className="w-40">
        <Select aria-label="Assignee" options={PEOPLE} defaultValue="all" />
      </div>
    </Toolbar>
  ),
};

/**
 * A panel header: a title and a count leading, square icon buttons trailing,
 * all `xs`. The editor sample's title bar, with one step instead of two.
 */
export const PanelHeader: Story = {
  render: () => (
    <Toolbar
      controlSize="xs"
      className="border-b-2 border-edge-default px-3 py-2"
      actions={
        <>
          <Button square aria-label="Refresh">
            <NerdIcon name="refresh" aria-hidden />
          </Button>
          <Button square aria-label="Close panel">
            <NerdIcon name="close" aria-hidden />
          </Button>
        </>
      }
    >
      <span className="font-display text-sm font-bold uppercase">Problems</span>
      <Badge accent="quiet">3</Badge>
    </Toolbar>
  ),
};

/**
 * On a phone the actions wrap under the leading cluster and keep to the end,
 * and each line keeps its own centre line. Rendered here in a 360px column.
 */
export const Wrapped: Story = {
  render: () => (
    <div className="w-[360px] border-2 border-dashed border-edge-subtle p-2">
      <Toolbar
        label="Board"
        actions={
          <>
            <Button>Clear</Button>
            <Button variant="primary">New card</Button>
          </>
        }
      >
        <div className="w-48">
          <Input aria-label="Filter" type="search" placeholder="id or title" />
        </div>
        <Button square aria-label="Settings">
          <NerdIcon name="settings" aria-hidden />
        </Button>
      </Toolbar>
    </div>
  ),
};
