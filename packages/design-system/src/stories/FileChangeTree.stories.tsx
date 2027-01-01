import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FileChangeTree } from '../components/docs/figures/FileChangeTree';
import { FigureFrame } from '../components/docs/figures/FigureFrame';
import { MATH_CHANGESET } from './figures/fixtures';

const meta: Meta<typeof FileChangeTree> = {
  title: 'Docs/Figures/FileChangeTree',
  component: FileChangeTree,
  tags: ['autodocs', 'stable'],
  args: { nodes: MATH_CHANGESET },
  parameters: { docs: { description: { component: 'A changeset drawn as its directory layout. Each top-level directory is a boxed column under one connector, files hang from a ruled tree with a change mark and a one-line note, and the footer tallies the change and switches between before, the change, and after. Use it in PR write-ups and release notes where a reader needs to see *where* a change landed, not just how big it was — for sizes alone, `ChangeSummary` is lighter.' } } },
};

export default meta;
type Story = StoryObj<typeof FileChangeTree>;

/** Three directories under one connector, with added, modified and removed files marked by intent. */
export const Default: Story = { render: (args) => <FigureFrame form="line" title="What changed"><FileChangeTree {...args} /></FigureFrame> };

/** The `after` view drops removed files and the change marks, leaving the tree as it now stands. */
export const AfterView: Story = { args: { defaultView: 'after' }, render: (args) => <FigureFrame form="line" title="After"><FileChangeTree {...args} /></FigureFrame> };

/** Labels are props, so a translated page translates the switch and the tallies too.
 *  Spanish rather than a CJK language on purpose: the shipped faces are latin-only,
 *  and `pnpm check:fonts` fails a story whose glyphs no shipped face draws. */
export const Translated: Story = {
  args: {
    viewLabels: { before: 'antes', changes: 'cambios', after: 'después' },
    changeLabels: { add: 'añadido', modify: 'modificado', remove: 'eliminado', rename: 'renombrado' },
  },
  render: (args) => <FigureFrame form="line" title="Qué cambió"><FileChangeTree {...args} /></FigureFrame>,
};

/** The marks keep their intent roles against the sketch surface. */
export const SketchTheme: Story = { render: (args) => <FigureFrame form="line" title="Sketch"><FileChangeTree {...args} /></FigureFrame>, globals: { level: 'sketch' } };

/** A long name wraps at a hyphen before anywhere else, and its mark stays on the first line. */
export const LongNames: Story = {
  args: {
    nodes: [
      {
        name: 'packages/design-system/',
        children: [
          { name: 'create-semantic-token-resolver.test.ts', change: 'add', note: 'Levels that fall back, and the ones that must not.' },
          { name: 'legacyResolverWithEveryOverrideInOneFile.ts', change: 'remove', note: 'Split in three.' },
        ],
      },
    ],
  },
  render: (args) => (
    <div className="max-w-72">
      <FileChangeTree {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const name = canvas.getByText('create-semantic-token-resolver.test.ts');
    const mark = name.parentElement!.querySelector('[data-slot="file-change-tree-mark"]')!.getBoundingClientRect();
    const box = name.getBoundingClientRect();
    await expect(box.height).toBeGreaterThan(mark.height * 2);
    await expect(mark.bottom).toBeLessThan(box.top + box.height / 2);
    const list = canvas.getByRole('list', { name: 'File changes' });
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  },
};
