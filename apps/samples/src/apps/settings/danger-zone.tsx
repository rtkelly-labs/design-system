'use client';

import { useState } from 'react';
import { AlertDialog, Button, Input, useOptionalToast } from '@umbound/design-system';
import { useWords } from '../../languages/useWords';
import { settingsWords } from './words';

const REPO = 'studio/media-transcoder';

type Action = (typeof ROWS)[number] | null;

const ROWS = ['archive', 'transfer', 'delete'] as const;

/**
 * A danger zone. Archive and transfer are one click to confirm; delete asks for
 * the repository name first, and the confirm button stays disabled until it is
 * typed. `AlertDialog` has no way to disable its own confirm button, so the
 * dialog's `footer` slot is used to supply a button that can be.
 */
export function DangerZone() {
  const words = useWords(settingsWords);
  const [action, setAction] = useState<Action>(null);
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState<Exclude<Action, null>[]>([]);
  const toast = useOptionalToast();
  const row = action && words[action];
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
      title: words[action].done,
      description: REPO,
    });
    close();
  }

  return (
    <section aria-labelledby="danger-heading">
      {/* The tab, and the red it turns the page's mark, have said where this is. */}
      <h2 id="danger-heading" className="sr-only">{words.tab.danger}</h2>
      <ul className="m-0 list-none p-0">
        {ROWS.map((id) => (
          <li key={id} className="grid items-center gap-x-12 gap-y-5 border-b strong:border-b-2 border-edge-default strong:border-edge-strong py-10 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <div>
              <h3 className="m-0 font-display text-2xl font-bold text-content-primary">{words[id].title}</h3>
              <p className="m-0 mt-1 max-w-[60ch] font-sans text-sm leading-relaxed text-content-secondary">{words[id].body}</p>
            </div>
            <Button
              type="button"
              // Red for the one that cannot be undone.
              variant={id === 'delete' ? 'danger' : undefined}
              size="sm"
              disabled={done.includes(id)}
              onClick={() => setAction(id)}
            >
              {done.includes(id) ? words.dangerDone : words[id].label}
            </Button>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={action !== null}
        onOpenChange={(next) => { if (!next) close(); }}
        onConfirm={confirm}
        title={row?.ask ?? ''}
        footer={
          <>
            <Button type="button" onClick={close}>
              {words.keep}
            </Button>
            <Button type="button" variant="danger" disabled={!ready} onClick={confirm}>
              {row?.confirm(REPO.split('/')[1]!)}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="m-0">{row?.body}</p>
          {needsName ? (
            <Input
              label={words.typeToConfirm(REPO)}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              helperText={words.caseSensitive}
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
