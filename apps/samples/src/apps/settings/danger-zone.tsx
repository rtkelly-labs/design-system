'use client';

import { useState } from 'react';
import { AlertDialog, Button, Input, useOptionalToast } from '@rtkelly-labs/design-system';

const REPO = 'studio/media-transcoder';

type Action = 'archive' | 'transfer' | 'delete' | null;

const ROWS: { id: Exclude<Action, null>; title: string; body: string; label: string }[] = [
  { id: 'archive', title: 'Archive this repository', body: 'Mark it read-only. Issues, pull requests and pushes are refused until it is unarchived.', label: 'Archive' },
  { id: 'transfer', title: 'Transfer ownership', body: 'Move it to another account or organisation. Webhooks and deploy keys come with it.', label: 'Transfer' },
  { id: 'delete', title: 'Delete this repository', body: 'Removes 214 deployments, 3 domains and every environment variable. It cannot be undone.', label: 'Delete' },
];

/**
 * A danger zone. Archive and transfer are one click to confirm; delete asks for
 * the repository name first, and the confirm button stays disabled until it is
 * typed. `AlertDialog` has no way to disable its own confirm button, so the
 * dialog's `footer` slot is used to supply a button that can be.
 */
export function DangerZone() {
  const [action, setAction] = useState<Action>(null);
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState<Exclude<Action, null>[]>([]);
  const toast = useOptionalToast();
  const row = ROWS.find((r) => r.id === action);
  const needsName = action === 'delete';
  const ready = !needsName || typed === REPO;

  function close() {
    setAction(null);
    setTyped('');
  }
  function confirm() {
    if (!action || !ready) return;
    setDone((d) => [...d, action]);
    toast?.show({
      intent: action === 'delete' ? 'danger' : 'warning',
      title: action === 'delete' ? 'Repository scheduled for deletion' : action === 'archive' ? 'Repository archived' : 'Transfer started',
      description: REPO,
    });
    close();
  }

  return (
    <section aria-labelledby="danger-heading">
      {/* The tab, and the red it turns the page's mark, have said where this is. */}
      <h2 id="danger-heading" className="sr-only">Danger zone</h2>
      <ul className="m-0 list-none p-0">
        {ROWS.map((r) => (
          <li key={r.id} className="grid items-center gap-x-12 gap-y-5 border-b strong:border-b-2 border-edge-default strong:border-edge-strong py-10 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <div>
              <h3 className="m-0 font-display text-2xl font-bold text-content-primary">{r.title}</h3>
              <p className="m-0 mt-1 max-w-[60ch] font-sans text-sm leading-relaxed text-content-secondary">{r.body}</p>
            </div>
            <Button
              type="button"
              // Red for the one that cannot be undone.
              variant={r.id === 'delete' ? 'danger' : undefined}
              size="sm"
              disabled={done.includes(r.id)}
              onClick={() => setAction(r.id)}
            >
              {done.includes(r.id) ? 'Done' : r.label}
            </Button>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={action !== null}
        onOpenChange={(next) => { if (!next) close(); }}
        onConfirm={confirm}
        title={row ? `${row.title}?` : ''}
        footer={
          <>
            <Button type="button" onClick={close}>
              Keep it
            </Button>
            <Button type="button" variant="danger" bracketed disabled={!ready} onClick={confirm}>
              {row?.label ?? ''} {REPO.split('/')[1]}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="m-0">{row?.body}</p>
          {needsName ? (
            <Input
              label={`Type ${REPO} to confirm`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              helperText="Case sensitive"
            />
          ) : null}
        </div>
      </AlertDialog>
    </section>
  );
}

export default function DangerZoneExample() {
  return (
    <div className="w-full max-w-2xl">
      <DangerZone />
    </div>
  );
}
