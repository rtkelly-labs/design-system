import type { Meta, StoryObj } from '@storybook/react-vite';
import { TerminalOutput } from '../components/docs/figures/TerminalOutput';
import { FigureFrame } from '../components/docs/figures/FigureFrame';

const meta: Meta<typeof TerminalOutput> = {
  title: 'Docs/Content/TerminalOutput',
  component: TerminalOutput,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: 'Terminal output printed in a document: a post, a guide, a report. Nothing in it runs; the terminal of a tool is `Terminal`. A failure is the loudest line, and ANSI colours are drawn in roles. Adapted from [mdxcn](https://github.com/keshav-exe/mdxcn), `registry/default/terminal/terminal.tsx`.' } } },
};

export default meta;
type Story = StoryObj<typeof TerminalOutput>;

/** Commands, comments, output, and success lines receive distinct roles. */
export const Default: Story = { args: { children: `$ pnpm test\n# running focused checks\n✓ 483 tests passed\nDone in 4.2s` }, render: (args) => <FigureFrame title="Shell"><TerminalOutput {...args} /></FigureFrame> };

/** A failure is found first: its lines and the count of it are in `intent.danger`, a warning in `intent.warning`, and what passed is quiet but for its tick. */
export const Failure: Story = {
  args: {
    children: `$ pnpm test paginate
✓ clamps the cursor into range
✓ returns an empty page past the end
✕ counts every item
  expected undefined to be 120
Tests  1 failed, 2 passed
$ tsc --noEmit
src/paginate.ts:13:23: error TS2551: Property 'lenght' does not exist on type 'T[]'.
$ eslint src
  24:1  warning  FIRST_PAGE is exported but never imported`,
  },
  render: (args) => <FigureFrame title="Shell"><TerminalOutput {...args} /></FigureFrame>,
};

/** What a program printed, passed in as it came. Its ANSI colours become roles, so they follow the Level. */
export const AnsiColours: Story = {
  args: {
    children: [
      '$ vitest run',
      ' \u001b[32m✓\u001b[39m src/cursor.test.ts \u001b[2m(4 tests)\u001b[22m \u001b[33m312ms\u001b[39m',
      ' \u001b[31m❯\u001b[39m src/paginate.test.ts \u001b[2m(3 tests | \u001b[22m\u001b[31m1 failed\u001b[39m\u001b[2m)\u001b[22m',
      '',
      '\u001b[41m\u001b[1m FAIL \u001b[22m\u001b[49m src/paginate.test.ts\u001b[2m > \u001b[22mcounts every item',
      '\u001b[31m\u001b[1mAssertionError\u001b[22m: expected undefined to be 120\u001b[39m',
      '\u001b[36m \u001b[2m❯\u001b[22m src/paginate.test.ts:\u001b[2m15:39\u001b[22m\u001b[39m',
    ].join('\n'),
  },
  render: (args) => <FigureFrame title="Vitest"><TerminalOutput {...args} /></FigureFrame>,
};

/** In a narrow pane, where scrolling sideways would hide the end of every message. */
export const Wrapped: Story = {
  args: { wrap: true, children: `$ tsc --noEmit\nsrc/paginate.ts:13:23: error TS2551: Property 'lenght' does not exist on type 'T[]'. Did you mean 'length'?` },
  render: (args) => <div className="max-w-sm"><FigureFrame title="Shell"><TerminalOutput {...args} /></FigureFrame></div>,
};

/** The prompt can match a different shell or local terminal convention. */
export const CustomPrompt: Story = { args: { prompt: '❯', children: `❯ git diff --check\n✓ clean\n` }, render: (args) => <FigureFrame title="Zsh"><TerminalOutput {...args} /></FigureFrame> };

/** Long output remains horizontally scrollable in the sketch level. */
export const SketchTheme: Story = { args: { children: `$ pnpm build-storybook\nOutput is intentionally preserved on one line for copying.` }, render: (args) => <FigureFrame title="Sketch"><TerminalOutput {...args} /></FigureFrame>, globals: { level: 'sketch' } };
