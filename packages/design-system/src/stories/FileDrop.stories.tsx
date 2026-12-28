import { useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileDrop } from '../components/FileDrop';
import { StagedFiles } from '../components/StagedFiles';
import type { StagedFile } from '../components/StagedFiles';
import { Stack } from '../components/Stack';

const meta: Meta<typeof FileDrop> = {
  title: 'Components/Actions & Forms/FileDrop',
  component: FileDrop,
  subcomponents: { StagedFiles },
  tags: ['autodocs', 'stable'],
  args: { label: 'Statements', onFiles: () => {} },
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
};

export default meta;
type Story = StoryObj<typeof FileDrop>;

/** Press it to choose files, or drop them on it. The rules are the helper text's to say. */
export const Default: Story = {
  args: { helperText: 'CSV, up to 10 MiB each.', accept: '.csv', maxBytes: 10 * 1024 ** 2, multiple: true },
};

const WAITING: StagedFile[] = [
  { id: 'jan', name: 'statement-january.csv', bytes: 48_200, state: 'sent' },
  { id: 'feb', name: 'statement-february.csv', bytes: 1_310_720, state: 'sending', percent: 62 },
  { id: 'mar', name: 'statement-march-corrected-after-the-second-review-by-finance.csv', bytes: 51_900, state: 'failed', note: 'The connection was lost.' },
  { id: 'apr', name: 'statement-april.csv', bytes: 47_600, state: 'ready' },
];

function Staging() {
  const [files, setFiles] = useState(WAITING);
  const given = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  return (
    <Stack>
      <FileDrop
        ref={field}
        label="Statements"
        helperText="CSV, up to 10 MiB each."
        accept=".csv"
        maxBytes={10 * 1024 ** 2}
        multiple
        onFiles={(taken) => setFiles([...files, ...taken.map((file): StagedFile => ({ id: `given-${given.current++}`, name: file.name, bytes: file.size, state: 'ready' }))])}
      />
      <StagedFiles
        label="Statements to send"
        files={files}
        onRemove={(id) => {
          // The list goes with its last file, and the button that was pressed with it.
          if (files.length === 1) field.current?.focus();
          setFiles(files.filter((file) => file.id !== id));
        }}
        onRetry={(id) => setFiles(files.map((file) => (file.id === id ? { ...file, state: 'sending', note: undefined } : file)))}
      />
    </Stack>
  );
}

/** With `StagedFiles` under it: one sent, one on its way, one that failed and can be sent again, and one waiting. */
export const WithStagedFiles: Story = { render: () => <Staging /> };

/** Something needs doing: no file was given, and the field says so as any other field does. */
export const WithAnError: Story = { args: { error: 'Add at least one statement.', multiple: true } };

/** Not now. It takes neither a press nor a drop. */
export const Disabled: Story = { args: { disabled: true, helperText: 'The period is closed.' } };
