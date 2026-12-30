import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeView } from '../components/code/CodeView';
import { COMPOUND_BUFFERS_PATH, LEAF_COLUMNS_PATH, packedTypeLines, rentalLines, returnLines, sourceUrl } from './codeFixtures';

const meta: Meta<typeof CodeView> = {
  title: 'Components/Code/CodeView',
  component: CodeView,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Source code to read and point at. The line numbers are the file’s, lines or parts of a line can be marked, and what there is to say about them is said underneath. Use `CodeBlock` for a snippet to copy in a document, and `DiffView` for a change.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof CodeView>;

/** A finding on part of a line, with what is wrong said under it. */
export const Finding: Story = {
  args: {
    path: LEAF_COLUMNS_PATH,
    href: sourceUrl(LEAF_COLUMNS_PATH),
    code: [packedTypeLines],
    marks: [{ line: 86, columns: [32, 47], tone: 'finding', note: 'CompoundBuffers uses LeafColumn too, so neither file can change alone.' }],
  },
};

/** Two parts of one file. The row between them says how much is left out, and the marks are what was searched for. */
export const Excerpts: Story = {
  args: {
    path: COMPOUND_BUFFERS_PATH,
    code: [rentalLines, returnLines],
    marks: [
      { line: 38, columns: [17, 27] },
      { line: 102, columns: [8, 18] },
    ],
  },
};

/** A range of lines, on paper, in code with no highlighting. Long lines wrap. */
export const Range: Story = {
  args: {
    code: 'export function total(rows) {\n  let sum = 0;\n  for (const row of rows) sum += row.price * row.quantity;\n  return sum;\n}\n',
    label: 'orders.js',
    wrap: true,
    marks: [{ line: 2, to: 4, note: 'Adds money as floating point numbers, so a long list can be a penny out.' }],
  },
  globals: { level: 'sketch' },
};

/** Nothing to show. */
export const Empty: Story = { args: { path: 'src/empty.ts', code: '' } };
