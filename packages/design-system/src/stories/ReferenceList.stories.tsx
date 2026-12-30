import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ReferenceList } from '../components/code/ReferenceList';
import { leafColumnUses } from './codeFixtures';

const meta: Meta<typeof ReferenceList> = {
  title: 'Components/Code/ReferenceList',
  component: ReferenceList,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Every place a name is used, as its line of code, grouped by file. A file folds, and its count can be read while it is closed. It lists what it is given and searches nothing.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof ReferenceList>;

/** Uses of one class in four files. The first three start open. */
export const Uses: Story = {
  args: { references: leafColumnUses },
  play: async ({ canvas, userEvent }) => {
    const lines = canvas.getByRole('region', { name: 'Emitter/Compound/CompoundSchema.cs', hidden: true });
    const last = canvas.getByText('CompoundSchema.cs');
    await expect(lines).not.toBeVisible();
    await userEvent.click(last);
    await expect(lines).toBeVisible();
    await userEvent.click(last);
  },
};

/** All folded: how much there is, and where. */
export const Folded: Story = { args: { references: leafColumnUses, openFiles: 0 }, globals: { level: 'sketch' } };

/** Places that are not uses. The noun is yours. */
export const OtherPlaces: Story = {
  args: {
    noun: ['call', 'calls'],
    references: [
      { path: 'src/cart.ts', line: 12, text: '  return total(rows) - total(refunds);', columns: [9, 14] },
      { path: 'src/cart.ts', line: 12, text: '  return total(rows) - total(refunds);', columns: [23, 28] },
    ],
  },
};

/** None. */
export const Empty: Story = { args: { references: [] } };
