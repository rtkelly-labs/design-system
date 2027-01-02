'use client';

import { useEffect, useRef } from 'react';
import type { HTMLAttributes, MouseEvent, RefAttributes } from 'react';
import { CheckIcon, CloseIcon, RefreshIcon } from '../icons';
import { cn } from '../lib/recipe';
import { formatBytes } from '../lib/units';
import { stagedFiles as stagedFilesMessages } from '../messages/en/traces';
import type { Labels } from '../messages/messages';
import { Button } from './Button';
import { useMessages } from './LocaleProvider';
import { Progress } from './Progress';

/** One file, and how far it has got. */
export interface StagedFile {
  /** Yours, and unique in the list: two files can share a name. */
  id: string;
  name: string;
  bytes: number;
  /** `ready` is waiting, `sending` is on its way, and `sent` and `failed` are over. */
  state: 'ready' | 'sending' | 'sent' | 'failed';
  /** How much of it has been sent, from 0 to 100. Leave it off when that is not known. */
  percent?: number;
  /** Why it failed, or anything else to say about it. */
  note?: string;
}

export interface StagedFilesProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  /** What the files are for: "Files to send". The list's accessible name. */
  label: string;
  /** The files, in the order they were given. Render it with none as well: nothing is drawn, and the first is then announced. Move focus when the last is removed: to the `FileDrop`, say. */
  files: readonly StagedFile[];
  /** Called to take one out, or to stop it while it is being sent. Without it there is no button. */
  onRemove?: (id: string) => void;
  /** Called to send a failed one again. Without it there is no button. */
  onRetry?: (id: string) => void;
  /** Merged into the root's classes. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'stagedFiles'>;
}

const count = (files: readonly StagedFile[], state: StagedFile['state']) => files.filter((file) => file.state === state).length;


/**
 * When the file whose button was pressed goes, focus moves to the same button on the next row that is
 * still there, or the one before. Not before it goes: a file that is stopped can stay in the list, and
 * a second press must not land on another file.
 */
function usePassFocusOn() {
  const leaving = useRef<{ row: Element | null; others: Element[] } | null>(null);
  useEffect(() => {
    const left = leaving.current;
    if (!left || left.row?.isConnected) return;
    leaving.current = null;
    if (document.activeElement === document.body) left.others.find((row) => row.isConnected)?.querySelector<HTMLElement>('[data-file-remove]')?.focus();
  });
  return ({ currentTarget }: MouseEvent<HTMLElement>) => {
    const row = currentTarget.closest('li');
    const rows = [...(row?.parentElement?.children ?? [])];
    const at = rows.findIndex((other) => other === row);
    leaving.current = { row, others: [...rows.slice(at + 1), ...rows.slice(0, at).reverse()] };
  };
}

/** Retry goes once the file is being sent. The row and not its Stop button, which a second press of the same key would then press. */
function stayOnRow({ currentTarget }: MouseEvent<HTMLElement>) {
  currentTarget.closest('li')?.focus();
}

/**
 * Files that have been given and are waiting, being sent, sent or failed. Put
 * it under a `FileDrop`.
 *
 * It draws what it is given and sends nothing: the files, the requests and the
 * order are yours. How many have been sent and have failed is announced as it
 * changes, and the percentage is not.
 *
 * @example
 * ```tsx
 * <StagedFiles label="Files to send" files={files} onRemove={remove} onRetry={send} />
 * ```
 */
export function StagedFiles(
  { ref, label, files, onRemove, onRetry, className, labels, ...props }: StagedFilesProps & RefAttributes<HTMLDivElement>,
) {
  const empty = files.length === 0;
  const passFocusOn = usePassFocusOn();
  const messages = useMessages('stagedFiles', stagedFilesMessages, labels);
  return (
    <div ref={ref} data-slot="staged-files" className={empty ? 'sr-only' : cn('border border-edge-default strong:border-2 strong:border-edge-strong', className)} {...props}>
      {/* Here before there is anything to say, or the first file would not be announced. */}
      {/* What has changed, for someone who cannot see the list change. */}
      <span role="status" className="sr-only">{empty ? '' : messages.summary({ files: files.length, sent: count(files, 'sent'), failed: count(files, 'failed') })}</span>
      {!empty && <ul aria-label={label} className="m-0 list-none divide-y divide-edge-default p-0">
        {files.map(({ id, name, bytes, state, percent, note }) => (
          <li key={id} tabIndex={-1} data-slot="staged-file" data-state={state} className="flex items-center gap-3 px-3 py-2">
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-1">
              <div className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1 truncate type-data text-content-primary" title={name}>{name}</span>
                <span className="shrink-0 type-note text-content-muted">
                  {state === 'sent' ? <span className="inline-flex items-center gap-1 text-intent-success"><CheckIcon /><span className="self-baseline">{messages.sent}</span></span> : formatBytes(bytes)}
                </span>
              </div>
              {state === 'sending' && <Progress label={messages.sending({ name })} hideLabel value={percent ?? null} />}
              {(note || state === 'failed') && <span className={cn('type-note', state === 'failed' ? 'type-strong text-intent-danger' : 'text-content-muted')}>{note || messages.notSent}</span>}
            </div>
            {state === 'failed' && onRetry && (
              <Button type="button" size="xs" variant="secondary" aria-label={messages.retrySending({ name })} onClick={(event) => { stayOnRow(event); onRetry(id); }}><RefreshIcon />{messages.retry}</Button>
            )}
            {onRemove && (
              <Button
                type="button"
                size="icon-xs"
                variant="bare"
                data-file-remove=""
                aria-label={state === 'sending' ? messages.stopSending({ name }) : messages.remove({ name })}
                onClick={(event) => { passFocusOn(event); onRemove(id); }}
              >
                <CloseIcon size="sm" />
              </Button>
            )}
          </li>
        ))}
      </ul>}
    </div>
  );
}
