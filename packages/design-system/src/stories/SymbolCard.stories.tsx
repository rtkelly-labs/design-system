import type { Meta, StoryObj } from '@storybook/react-vite';
import { SymbolCard } from '../components/code/SymbolCard';
import { leafColumn } from './codeFixtures';

const meta: Meta<typeof SymbolCard> = {
  title: 'Components/Code/SymbolCard',
  component: SymbolCard,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'What a name in code is: its kind, how it is declared, what it is for, where it is, and how much uses it. For what is selected in a drawing or a list. `SymbolPopover` opens the same details from the name itself.',
      },
    },
  },
  decorators: [(Story) => <div className="max-w-md"><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof SymbolCard>;

/** A class, with everything a tool might know about it. */
export const Class: Story = { args: { symbol: leafColumn } };

/** A long declaration, in a type set that wraps it, and nothing that uses it. */
export const LongSignature: Story = {
  args: {
    symbol: {
      name: 'EmitWriteRentals',
      kind: 'method',
      container: 'CompoundBuffers',
      signature: 'public static void EmitWriteRentals(IndentedWriter writer, TargetClassModel model, string sizeExpr, string varPrefix = "buffer_")',
      path: 'Emitter/Compound/CompoundBuffers.cs',
      line: 31,
      uses: { count: 0 },
    },
  },
  globals: { level: 'sketch' },
};

/** The least there is to say. */
export const NameAndKind: Story = { args: { symbol: { name: 'total', kind: 'function' } } };
