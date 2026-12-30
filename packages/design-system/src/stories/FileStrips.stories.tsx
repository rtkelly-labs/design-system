import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileStrips } from '../components/code/FileStrips';
import { leafColumnPlaces, sourceUrl } from './codeFixtures';

const meta: Meta<typeof FileStrips> = {
  title: 'Components/Code/FileStrips',
  component: FileStrips,
  tags: ['autodocs', 'preview'],
  parameters: {
    docs: {
      description: {
        component:
          'Files as bars, each as long as its code, marked where something is. It answers "where in here?" for many files at once. The bars share one scale, so a long file looks long. For the lines themselves use `ReferenceList`.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof FileStrips>;

const uses = leafColumnPlaces.map(({ path, lines, at }) => ({ path, lines, href: sourceUrl(path), marks: at.map((line) => ({ line })) }));

/** Every use of one class, by file. */
export const Uses: Story = { args: { files: uses, noun: ['use', 'uses'] } };

/** What a check found, over what was looked for. A mark can cover a run of lines. */
export const Findings: Story = {
  args: {
    noun: ['mark', 'marks'],
    files: [
      { path: 'src/cart.ts', lines: 420, marks: [{ line: 12, to: 60 }, { line: 48, tone: 'finding' }, { line: 300, to: 340 }] },
      { path: 'src/order.ts', lines: 180, marks: [{ line: 90, to: 120, tone: 'finding' }] },
      { path: 'src/index.ts', lines: 6, marks: [] },
    ],
  },
  globals: { level: 'sketch' },
};

/** None. */
export const Empty: Story = { args: { files: [] } };
