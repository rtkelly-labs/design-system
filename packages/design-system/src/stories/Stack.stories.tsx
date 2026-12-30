import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Inline } from '../components/Inline';
import { Input } from '../components/Input';
import { Stack } from '../components/Stack';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../components/Tabs';

const meta: Meta<typeof Stack> = {
  title: 'Foundations/Stack',
  component: Stack,
  tags: ['autodocs', 'experimental'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof Stack>;

/**
 * A column of fields, spaced by the gap of its step. Unsized, it is `md`'s
 * 12px apart and every field is 40px tall.
 */
export const Default: Story = {
  render: () => (
    <Stack className="max-w-sm">
      <Input label="Email" placeholder="you@example.com" />
      <Input label="Password" type="password" />
      <Inline justify="end">
        <Button variant="primary">Sign in</Button>
      </Inline>
    </Stack>
  ),
};

/**
 * A touch form: `controlSize="lg"` on the column, and every field and button in
 * it is 48px — past WCAG 2.5.5's 44px — without one of them being told.
 */
export const Touch: Story = {
  render: () => (
    <Stack controlSize="lg" className="max-w-sm">
      <Input label="Email" placeholder="you@example.com" />
      <Input label="Password" type="password" />
      <Button variant="primary">Sign in</Button>
    </Stack>
  ),
};

/**
 * The nearest declaration wins: an `sm` row inside an `lg` column. The column's
 * field is 48px, the row's buttons 32px — by custom-property inheritance, at
 * any depth, with nothing unrolled.
 */
export const Nested: Story = {
  render: () => (
    <Stack controlSize="lg" className="max-w-md">
      <Input label="Search" type="search" placeholder="anything" />
      <Inline controlSize="sm">
        <Button>Recent</Button>
        <Button>Starred</Button>
        <Button>Mine</Button>
      </Inline>
    </Stack>
  ),
};

/**
 * A wide table and a tab strip in a 240px pane, in a column that does not
 * stretch its items. The column stays inside the pane and they scroll in it.
 */
export const WideContentInANarrowPane: Story = {
  render: () => (
    <div data-testid="pane" className="w-60">
      <Stack align="start">
        <Stack>
          <Table label="Runs">
            <TableHeader>
              <TableRow><TableHead>Statement</TableHead><TableHead>Territory</TableHead><TableHead>Royalties</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              <TableRow><TableCell>September</TableCell><TableCell>Netherlands</TableCell><TableCell>1,284,003</TableCell></TableRow>
            </TableBody>
          </Table>
        </Stack>
        <EmptyState
          title="No runs"
          description="A run appears here when it starts."
          action={(
            <Tabs defaultValue="month">
              <TabsList label="Period">
                <TabsTab value="month">Month</TabsTab>
                <TabsTab value="quarter">Quarter</TabsTab>
                <TabsTab value="year">Year</TabsTab>
              </TabsList>
              <TabsPanel value="month" className="pt-2 type-note">By month</TabsPanel>
              <TabsPanel value="quarter" className="pt-2 type-note">By quarter</TabsPanel>
              <TabsPanel value="year" className="pt-2 type-note">By year</TabsPanel>
            </Tabs>
          )}
        />
      </Stack>
    </div>
  ),
};
