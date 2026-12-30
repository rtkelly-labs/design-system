import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ContextMenu } from '../components/ContextMenu';
import { Input } from '../components/Input';
import { Menu, MenuItem, MenuSeparator } from '../components/Menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';

const meta: Meta<typeof ContextMenu> = {
  title: 'Components/Overlays/ContextMenu',
  component: ContextMenu,
  tags: ['autodocs', 'stable'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    trigger: { control: false, description: 'What the menu is about, and the area that opens it.' },
    children: { control: false, description: '`MenuItem`, `MenuRadioGroup` and `MenuSeparator`, in order.' },
  },
};

export default meta;
type Story = StoryObj<typeof ContextMenu>;

const STAGE = 'min-h-96 bg-surface-base p-8 text-content-primary';

const SERVICES = [
  { name: 'api-gateway', region: 'eu-west-2', version: '4.12.0' },
  { name: 'billing', region: 'eu-west-2', version: '2.3.1' },
  { name: 'search', region: 'us-east-1', version: '7.0.4' },
];

function ServiceActions() {
  return (
    <>
      <MenuItem>Restart</MenuItem>
      <MenuItem>Copy name</MenuItem>
      <MenuSeparator />
      <MenuItem intent="danger">Delete</MenuItem>
    </>
  );
}

function CardActions() {
  return (
    <>
      <MenuItem>Assign to me</MenuItem>
      <MenuItem>Move to done</MenuItem>
    </>
  );
}

function BoardActions() {
  return (
    <>
      <MenuItem>New card</MenuItem>
      <MenuItem>Paste</MenuItem>
    </>
  );
}

function ReleaseActions() {
  return (
    <>
      <MenuItem>Duplicate</MenuItem>
      <MenuItem intent="danger">Discard</MenuItem>
    </>
  );
}

const openOn = (text: string, along = 24): Story['play'] => async ({ canvasElement }) => {
  const target = await within(canvasElement).findByText(text);
  const { left, bottom } = target.getBoundingClientRect();
  await userEvent.pointer({ keys: '[MouseRight]', target, coords: { clientX: left + along, clientY: bottom - 8 } });
};

/**
 * Rows of a table, each opening a menu about itself. The same actions are in
 * the row's own `Menu`, because nothing on the screen says that a right click
 * does anything.
 */
export const OnARow: Story = {
  render: () => (
    <div className={STAGE}>
      <Table label="Services">
        <TableHeader>
          <TableRow><TableHead>Service</TableHead><TableHead>Region</TableHead><TableHead>Version</TableHead><TableHead>Actions</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {SERVICES.map(({ name, region, version }) => (
            <ContextMenu
              key={name}
              label={`Actions for ${name}`}
              trigger={
                <TableRow>
                  <TableCell>{name}</TableCell><TableCell>{region}</TableCell><TableCell>{version}</TableCell>
                  <TableCell><Menu trigger={<Button size="xs" aria-label={`Actions for ${name}`}>Actions</Button>}><ServiceActions /></Menu></TableCell>
                </TableRow>
              }
            >
              <ServiceActions />
            </ContextMenu>
          ))}
        </TableBody>
      </Table>
    </div>
  ),
  play: openOn('billing'),
};

/**
 * One area inside another. The card's menu opens over the card, and the
 * board's everywhere else. Each has a button with the same actions.
 */
export const NestedAreas: Story = {
  render: () => (
    <ContextMenu
      label="Board"
      trigger={
        <div className={STAGE}>
          <div className="mb-4"><Menu trigger={<Button size="xs">Board actions</Button>}><BoardActions /></Menu></div>
          <ContextMenu
            label="Rotate the signing keys"
            trigger={
              <Card variant="panel" title="Rotate the signing keys" className="max-w-sm">
                <p className="mb-4">Due on Friday.</p>
                <Menu trigger={<Button size="xs">Card actions</Button>}><CardActions /></Menu>
              </Card>
            }
          >
            <CardActions />
          </ContextMenu>
        </div>
      }
    >
      <BoardActions />
    </ContextMenu>
  ),
  play: openOn('Due on Friday.', 160),
};

/** A field inside the area keeps the browser's menu, for paste and spelling. The rest of the card opens its own. */
export const AroundAField: Story = {
  render: () => (
    <div className={STAGE}>
      <ContextMenu
        label="Release"
        trigger={
          <Card variant="panel" title="Release" className="max-w-sm">
            <div className="mb-4"><Input label="Title" defaultValue="Quieter alerts" /></div>
            <Menu trigger={<Button size="xs">Release actions</Button>}><ReleaseActions /></Menu>
          </Card>
        }
      >
        <ReleaseActions />
      </ContextMenu>
    </div>
  ),
};
