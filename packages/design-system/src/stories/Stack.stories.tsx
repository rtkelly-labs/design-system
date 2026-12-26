import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components/Button';
import { Inline } from '../components/Inline';
import { Input } from '../components/Input';
import { Stack } from '../components/Stack';

const meta: Meta<typeof Stack> = {
  title: 'Foundations/Stack',
  component: Stack,
  tags: ['autodocs', 'experimental', 'tier:atom'],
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
