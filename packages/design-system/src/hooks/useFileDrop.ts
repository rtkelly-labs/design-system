'use client';

import { useState } from 'react';
import type { DragEvent } from 'react';
import { sortFiles } from '../lib/files';
import type { FileRules, RefusedFile } from '../lib/files';

export interface UseFileDropOptions extends FileRules {
  /** Called once a drop, with the files the rules take and the ones they do not. */
  onFiles: (files: File[], refused: RefusedFile[]) => void;
  /** Let files fall through to whatever is behind. */
  disabled?: boolean;
}

const carriesFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

/** A folder arrives as a file of no use, and only the item it came in knows. */
function foldersIn({ files, items }: DataTransfer): Set<File> {
  const entries = Array.from(items ?? []).filter((item) => item.kind === 'file').map((item) => item.webkitGetAsEntry?.());
  return new Set(Array.from(files).filter((_, at) => entries[at]?.isDirectory));
}

/**
 * Makes any element somewhere files can be dropped. Spread `dropProps` on it,
 * and draw `over` while files are held above it. Of two, one inside the other,
 * the inner one takes the drop.
 *
 * A drop cannot be done from a keyboard, so use it beside a way to choose
 * files, or use `FileDrop`, which is both. Anything else that is dragged, such
 * as text or a card, is left alone.
 */
export function useFileDrop({ onFiles, disabled = false, ...rules }: UseFileDropOptions) {
  const [over, setOver] = useState(false);
  const hold = (event: DragEvent) => {
    if (disabled || !carriesFiles(event)) return;
    // Something inside has it, and this may have been lit on the way there.
    if (event.isDefaultPrevented()) {
      setOver(false);
      return;
    }
    // Without this the browser opens the file in place of the page.
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setOver(true);
  };
  return {
    over: over && !disabled,
    dropProps: {
      onDragEnter: hold,
      onDragOver: hold,
      onDragLeave: (event: DragEvent) => {
        // Moving onto something inside is leaving too, as far as the event is concerned. A frame inside is a
        // page of its own: the rest of the drag is told to that page and never to this one.
        const to = event.relatedTarget;
        if (!(to instanceof Node && event.currentTarget.contains(to)) || to instanceof HTMLIFrameElement) setOver(false);
      },
      onDrop: (event: DragEvent) => {
        setOver(false);
        if (disabled || !carriesFiles(event) || event.isDefaultPrevented()) return;
        event.preventDefault();
        const { taken, refused } = sortFiles(Array.from(event.dataTransfer.files), rules, foldersIn(event.dataTransfer));
        onFiles(taken, refused);
      },
    },
  };
}
