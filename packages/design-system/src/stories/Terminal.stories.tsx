import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Terminal, type TerminalRun } from '../components/Terminal';

const meta: Meta<typeof Terminal> = {
  title: 'Components/Data/Terminal',
  component: Terminal,
  tags: ['autodocs', 'stable'],
  parameters: { docs: { description: { component: "A tool's terminal pane: the commands run in it, what each printed and how each ended. It draws a session and runs nothing. To print a transcript in a post or a guide, use `TerminalOutput`." } } },
  decorators: [(Story) => <div className="h-72 border border-edge-default"><Story /></div>],
};

export default meta;
type Story = StoryObj<typeof Terminal>;

const TYPES: TerminalRun = { id: 'types', command: 'pnpm typecheck', output: 'No errors in 5 files', exitCode: 0 };
const TESTS: TerminalRun = {
  id: 'tests',
  command: 'pnpm test paginate',
  output: [
    ' \u001b[32m✓\u001b[39m clamps the cursor into range',
    ' \u001b[31m✕ counts every item\u001b[39m',
    '',
    '\u001b[41m\u001b[1m FAIL \u001b[22m\u001b[49m src/paginate.test.ts',
    '\u001b[31mAssertionError: expected undefined to be 120\u001b[39m',
  ].join('\n'),
  exitCode: 1,
};

/** A run that failed says so beside its command, and its prompt is in `intent.danger`. ANSI colours in the output are drawn as roles. */
export const Session: Story = { args: { runs: [TYPES, TESTS] } };

/** A run with no exit code is still going, and a cursor waits under what it has printed so far. */
export const Running: Story = { args: { runs: [TYPES, { id: 'build', command: 'pnpm build', output: '✓ tokens built\nBundling 142 modules' }] } };

function Echo() {
  const [runs, setRuns] = useState<readonly TerminalRun[]>([TYPES]);
  return (
    <Terminal
      runs={runs}
      onCommand={(command) => setRuns((now) => (command === 'clear' ? [] : [...now, { id: String(now.length), command, output: command.replace(/^echo /, ''), exitCode: 0 }]))}
    />
  );
}

/** `onCommand` adds a prompt. Enter hands the command over, and the up and down arrows go through earlier ones. Here each is echoed, and `clear` clears. */
export const WithPrompt: Story = { render: () => <Echo /> };

/** In a narrow pane, where scrolling sideways would hide the end of every message. */
export const Wrapped: Story = {
  args: { wrap: true, runs: [{ id: 'types', command: 'pnpm typecheck', output: "src/paginate.ts:13:23: error TS2551: Property 'lenght' does not exist on type 'T[]'. Did you mean 'length'?", exitCode: 2 }] },
  decorators: [(Story) => <div className="h-full max-w-sm"><Story /></div>],
};
