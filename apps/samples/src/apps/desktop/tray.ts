/** Files given to the desktop and not yet to an app: plain data, so the rules can be tested without a browser. */

import type { StagedFile } from '@rtkelly-labs/design-system';

export interface TrayFile extends StagedFile {
  file: File;
}

export type TrayAction =
  | { type: 'add'; files: readonly File[] }
  | { type: 'remove'; id: string }
  /** Everything that was waiting has gone to one place, named by `to`. */
  | { type: 'send'; to: string };

export function reduceTray(tray: readonly TrayFile[], action: TrayAction): readonly TrayFile[] {
  switch (action.type) {
    case 'add': {
      const next = Math.max(0, ...tray.map((one) => Number(one.id))) + 1;
      return [...tray, ...action.files.map((file, i): TrayFile => ({ id: String(next + i), name: file.name, bytes: file.size, state: 'ready', file }))];
    }
    case 'remove':
      return tray.filter((one) => one.id !== action.id);
    case 'send':
      return tray.map((one) => (one.state === 'ready' ? { ...one, state: 'sent', note: action.to } : one));
  }
}

export const waiting = (tray: readonly TrayFile[]): File[] => tray.filter((one) => one.state === 'ready').map((one) => one.file);
