'use client';

import { useRef } from 'react';
import { Drawer, Button, FileDrop, Stack, StagedFiles } from '@rtkelly-labs/design-system';
import { aboutFolders } from '../../samples/files';
import { waiting } from './tray';
import type { TrayAction, TrayFile } from './tray';

export interface Takes {
  /** Where in the app files would go, as it is now. */
  into: string;
  give: (files: File[]) => void;
}

/** An app that can do something with files. */
export interface Taker extends Takes {
  id: string;
  name: string;
}

export interface FilesProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tray: readonly TrayFile[];
  /** Folders that were just dropped and not taken. */
  folders: readonly string[];
  takers: readonly Taker[];
  onAdd: (files: File[]) => void;
  onAction: (action: TrayAction) => void;
  onSend: (to: Taker) => void;
}

/**
 * Files on their way to an app. They wait here, so that they can be gathered
 * from more than one place and the app found afterwards.
 */
export function Files({ open, onOpenChange, tray, folders, takers, onAdd, onAction, onSend }: FilesProps) {
  const field = useRef<HTMLInputElement>(null);
  const ready = waiting(tray).length;
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Files"
      footer={ready > 0 && (
        <div className="flex flex-col gap-2">
          {takers.length === 0
            ? <p className="m-0 text-sm text-content-secondary">No open app is ready for files. Open an issue in the inbox to attach them to it.</p>
            : takers.map((taker) => (
              <Button key={taker.id} onClick={() => onSend(taker)}>Send {ready} to {taker.into} in {taker.name}</Button>
            ))}
        </div>
      )}
    >
      <Stack>
        <FileDrop ref={field} label="Add files" helperText="Or drop them anywhere on the desktop." error={aboutFolders(folders)} multiple onFiles={(files) => onAdd(files)} />
        <StagedFiles label="Files" files={tray} onRemove={(id) => {
          // The list goes with its last file, and the button that was pressed with it.
          if (tray.length === 1) field.current?.focus();
          onAction({ type: 'remove', id });
        }} />
      </Stack>
    </Drawer>
  );
}
