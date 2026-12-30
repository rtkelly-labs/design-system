import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor } from 'storybook/test';
import { CodeView } from '../components/code/CodeView';
import { SymbolPopover } from '../components/code/SymbolPopover';
import { COMPOUND_BUFFERS_PATH, leafColumn, rentalLines } from './codeFixtures';

const meta: Meta<typeof SymbolPopover> = {
  title: 'Components/Code/SymbolPopover',
  component: SymbolPopover,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'A name in text or code that says what it is when pressed. It takes the type of the text around it, and is underlined. It opens on a press and not on hover, so it works by touch and from the keyboard.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof SymbolPopover>;

/** In a line of `CodeView`, open. */
export const InCode: Story = {
  args: { symbol: leafColumn, defaultOpen: true },
  render: (args) => (
    <div className="min-h-96">
      <CodeView
        path={COMPOUND_BUFFERS_PATH}
        code={[rentalLines]}
        marks={[{ line: 38, columns: [17, 27], tone: 'plain', render: (text) => <SymbolPopover {...args}>{text}</SymbolPopover> }]}
      />
    </div>
  ),
};

/** In a sentence. Press it to open. */
export const InText: Story = {
  args: { symbol: leafColumn },
  render: (args) => (
    <p className="m-0 min-h-80 max-w-prose type-body">
      Every column of a nested type becomes one <SymbolPopover {...args} />, so the rest of the generator never sees the nesting.
    </p>
  ),
  play: async ({ canvas, userEvent }) => {
    const name = canvas.getByRole('button', { name: 'LeafColumn' });
    await userEvent.click(name);
    const details = await screen.findByRole('dialog', { name: 'LeafColumn' });
    await waitFor(() => expect(details).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await expect(name).toHaveFocus();
  },
};

/** A name that reads differently here from how it is declared. The popover still has the symbol's own name. */
export const AnotherWord: Story = {
  args: { symbol: leafColumn, children: 'leaf columns' },
  render: (args) => <p className="m-0 min-h-80 max-w-prose type-body">The generator flattens every type into <SymbolPopover {...args} />.</p>,
};
