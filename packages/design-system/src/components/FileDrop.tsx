'use client';

import { useState } from 'react';
import type { ChangeEvent, InputHTMLAttributes, RefAttributes } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { mergeProps } from '@base-ui/react/merge-props';
import { useFileDrop } from '../hooks/useFileDrop';
import { UploadIcon } from '../icons';
import { sortFiles } from '../lib/files';
import type { FileRules, RefusedFile } from '../lib/files';
import { recipe } from '../lib/recipe';
import { formatBytes } from '../lib/units';
import { FieldFrame } from './fieldFrame';
import type { FieldProps } from './fieldFrame';
import { useMessages } from './LocaleProvider';
import { fileDrop as fileDropMessages } from '../messages/en/controls';
import type { Labels, MessagesOf } from '../messages/messages';

const fileDrop = recipe({
  slots: {
    // The input is the area, so a press, a drop, the focus ring and the caller's props are all its own.
    // Dashed for the reason `EmptyState` is: a container waiting for something. The browser's
    // "No file chosen" is drawn at no size, since forced colours would show it in any colour.
    input:
      'peer block h-24 w-full cursor-pointer border strong:border-2 border-dashed border-edge-default bg-surface-base text-[0px] file:hidden '
      + 'transition-colors duration-quick motion-reduce:transition-none disabled:cursor-not-allowed',
    words:
      'pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center type-body text-content-secondary',
  },
  variants: {
    disabled: { true: { words: 'text-content-muted' }, false: { input: 'hover:border-edge-strong', words: 'peer-hover:text-content-primary' } },
    invalid: { true: { input: 'border-intent-danger hover:border-intent-danger' } },
    over: { true: { input: 'border-solid border-accent-primary bg-surface-raised hover:border-accent-primary', words: 'text-content-primary' } },
  },
});

export interface FileDropProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'accept' | 'className' | 'multiple' | 'type' | 'value' | 'defaultValue' | 'name' | 'onChange' | 'required'>,
    Omit<FieldProps, 'accent'>,
    FileRules {
  /** Called with the files that were taken, and with the ones that were not and why. Either list can be empty. */
  onFiles: (files: File[], refused: RefusedFile[]) => void;
  /** What the area says. The `prompt` or `promptMultiple` message unless it is given something else. */
  prompt?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'fileDrop'>;
}

/** Why a file was not taken, in a sentence. */
function because({ file, reason }: RefusedFile, messages: MessagesOf<'fileDrop'>, maxBytes?: number): string {
  switch (reason) {
    case 'type': return messages.refusedType({ name: file.name });
    case 'size': return messages.refusedSize({ name: file.name, size: formatBytes(file.size), most: formatBytes(maxBytes ?? 0) });
    case 'count': return messages.refusedCount({ name: file.name });
    case 'folder': return messages.refusedFolder({ name: file.name });
  }
}

/** The first in a sentence, and how many more there were. Empty when every file was taken. */
function whyNot([first, ...others]: RefusedFile[], messages: MessagesOf<'fileDrop'>, maxBytes?: number): string {
  if (!first) return '';
  return messages.refused({ reason: because(first, messages, maxBytes), others: others.length });
}

/**
 * Somewhere to give a page files: press it to choose them, or drop them on it.
 *
 * It holds nothing. `onFiles` hands over what was taken, and `StagedFiles`
 * shows it while it waits, is sent or fails. A drop is held to `accept` just as
 * the picker is, and a file that was not taken is announced, and named under the
 * area with the reason, until files are given again or you pass an `error` of your own.
 *
 * The browser's own validation cannot see what you hold, so there is no
 * `required`: pass an `error` when a form is sent without files.
 *
 * To let files be dropped on something larger, such as a whole page, put
 * `useFileDrop` on that as well.
 *
 * @example
 * ```tsx
 * <FileDrop label="Statements" accept=".csv" maxBytes={10 * 1024 ** 2} multiple onFiles={stage} />
 * ```
 */
export function FileDrop(
  {
    ref,
    label,
    error,
    helperText,
    accept,
    maxBytes,
    /** Take more than one file at a time. */
    multiple = false,
    /** Takes no files, chosen or dropped, and greys the label with the area. */
    disabled = false,
    onFiles,
    prompt,
    className,
    id,
    labels,
    ...props
  }: FileDropProps & RefAttributes<HTMLInputElement>,
) {
  const messages = useMessages('fileDrop', fileDropMessages, labels);
  // The sentence and not the files, since the rules can change before the next ones are given.
  const [refusal, setRefusal] = useState('');
  // Counted, so that the same refusal twice is announced twice.
  const [given, setGiven] = useState(0);
  const give = (files: File[], left: RefusedFile[]) => {
    setRefusal(whyNot(left, messages, maxBytes));
    setGiven((times) => times + 1);
    onFiles(files, left);
  };
  const { over, dropProps } = useFileDrop({ accept, maxBytes, multiple, disabled, onFiles: give });
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const { taken, refused: left } = sortFiles(Array.from(event.target.files ?? []), { accept, maxBytes, multiple });
    // Emptied, or choosing the same file again would not be a change.
    event.target.value = '';
    if (taken.length + left.length > 0) give(taken, left);
  };
  const message = error ?? (refusal || undefined);
  const styles = fileDrop({ invalid: Boolean(message), disabled, over });
  return (
    <FieldFrame label={label} error={message} helperText={helperText} disabled={disabled}>
      <div data-slot="file-drop" className="relative">
        <BaseField.Control
          ref={ref}
          id={id}
          data-slot="file-drop-input"
          data-over={over || undefined}
          className={styles.input({ class: className })}
          {...mergeProps<'input'>(dropProps, props)}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={choose}
        />
        <div aria-hidden className={styles.words()}>
          <UploadIcon size="md" />
          {prompt ?? (multiple ? messages.promptMultiple : messages.prompt)}
        </div>
        {/* A field's error is not announced, because a form's summary does that. This one answers a drop, which moves no focus. */}
        <span role="status" className="sr-only">{error === undefined && refusal ? <span key={given}>{refusal}</span> : null}</span>
      </div>
    </FieldFrame>
  );
}
