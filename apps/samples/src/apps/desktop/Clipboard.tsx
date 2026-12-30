'use client';

import { useRef, useState } from 'react';
import { Button, CheckIcon, CloseIcon, CopyIcon, Drawer, EmptyState, FileDrop, InlineAction, Stack, StagedFiles, Tabs, TabsList, TabsPanel, TabsTab, useCopyToClipboard } from '@rtkelly-labs/design-system';
import type { Copy } from './copies';
import type { Place } from './trail';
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

/** More than three lines of a drawer hold. The rest is copied and not drawn. */
const SEEN = 500;

export type ClipboardTab = 'copied' | 'files';

export interface ClipboardProps {
  /** Which half of it is open, or `null`. */
  tab: ClipboardTab | null;
  onTab: (tab: ClipboardTab | null) => void;
  copies: readonly Copy[];
  onCopy: (copy: Copy) => void;
  onDrop: (text: string) => void;
  /** What a place is called. */
  nameOf: (place: Place) => string;
  onOpen: (place: Place) => void;
  tray: readonly TrayFile[];
  /** Folders that were just dropped and not taken. */
  folders: readonly string[];
  takers: readonly Taker[];
  onAdd: (files: File[]) => void;
  onAction: (action: TrayAction) => void;
  onSend: (to: Taker) => void;
}

/**
 * What is on its way from one app to another: the text copied in them, and
 * files, which wait here so that they can be gathered from more than one place
 * and the app found afterwards.
 */
export function Clipboard({ tab, onTab, copies, onCopy, onDrop, nameOf, onOpen, tray, folders, takers, onAdd, onAction, onSend }: ClipboardProps) {
  // Kept while the drawer closes, so that it does not change as it goes.
  const [last, setLast] = useState<ClipboardTab>('copied');
  if (tab && tab !== last) setLast(tab);
  const shown = tab ?? last;
  const field = useRef<HTMLInputElement>(null);
  const ready = waiting(tray).length;
  return (
    <Drawer
      open={tab !== null}
      onOpenChange={(open) => onTab(open ? shown : null)}
      title="Clipboard"
      footer={shown === 'files' && ready > 0 && (
        <div className="flex flex-col gap-2">
          {takers.length === 0
            ? <p className="m-0 text-sm text-content-secondary">No open app is ready for files. Open an issue in the inbox to attach them to it.</p>
            : takers.map((taker) => (
              <Button key={taker.id} onClick={() => onSend(taker)}>Send {ready} to {taker.into} in {taker.name}</Button>
            ))}
        </div>
      )}
    >
      <Tabs value={shown} onValueChange={(next) => onTab(next as ClipboardTab)}>
        <TabsList label="Clipboard">
          <TabsTab value="copied">Copied</TabsTab>
          <TabsTab value="files">Files</TabsTab>
        </TabsList>
        <TabsPanel value="copied" className="pt-4">
          {copies.length === 0
            ? <EmptyState title="Nothing copied yet" description="Text you copy in an app is kept here until you close the desktop. Secret keys are left out." />
            : <Copies {...{ copies, onCopy, onDrop, nameOf, onOpen }} />}
        </TabsPanel>
        <TabsPanel value="files" className="pt-4">
          <Stack>
            <FileDrop ref={field} label="Add files" helperText="Or drop them anywhere on the desktop." error={aboutFolders(folders)} multiple onFiles={(files) => onAdd(files)} />
            <StagedFiles label="Files" files={tray} onRemove={(id) => {
              // The list goes with its last file, and the button that was pressed with it.
              if (tray.length === 1) field.current?.focus();
              onAction({ type: 'remove', id });
            }} />
          </Stack>
        </TabsPanel>
      </Tabs>
    </Drawer>
  );
}

function Copies({ copies, onCopy, onDrop, nameOf, onOpen }: Pick<ClipboardProps, 'copies' | 'onCopy' | 'onDrop' | 'nameOf' | 'onOpen'>) {
  const { copied, failed, copy } = useCopyToClipboard();
  /** The text that was copied from here last. */
  const [last, setLast] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  return (
    <>
      <p role="status" className="sr-only">{copied ? 'Copied' : failed ? 'Copy blocked' : ''}</p>
      <ul ref={list} tabIndex={-1} aria-label="Copied" className="m-0 flex list-none flex-col gap-2 p-0">
        {copies.map((one) => (
          <li key={one.text} className="flex items-start gap-2 border strong:border-2 border-edge-default bg-surface-raised p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 line-clamp-3 font-mono text-sm break-words whitespace-pre-wrap">{one.text.slice(0, SEEN)}</p>
              <p className="m-0 mt-1 text-sm"><InlineAction onClick={() => onOpen(one.from)}>From {nameOf(one.from)}</InlineAction></p>
            </div>
            <Button
              size="icon-xs"
              variant="quiet"
              aria-label={`Copy ${one.text.slice(0, 40)}`}
              onClick={async () => {
                if (!(await copy(one.text))) return;
                setLast(one.text);
                onCopy(one);
              }}
            >
              {copied && one.text === last ? <CheckIcon size="sm" /> : <CopyIcon size="sm" />}
            </Button>
            <Button
              size="icon-xs"
              variant="quiet"
              aria-label={`Remove ${one.text.slice(0, 40)}`}
              onClick={() => {
                // The button goes with its row.
                list.current?.focus();
                onDrop(one.text);
              }}
            >
              <CloseIcon size="sm" />
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
