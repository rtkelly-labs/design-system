'use client';

import { useState } from 'react';
import { AlertDialog, Button } from '@rtkelly-labs/design-system';

export default function DeleteProject() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="danger" bracketed disabled={deleted} onClick={() => setOpen(true)}>
        {deleted ? 'Deleted' : 'Delete project'}
      </Button>
      {deleted ? (
        <Button size="xs" onClick={() => setDeleted(false)}>
          Reset
        </Button>
      ) : null}
      <AlertDialog
        open={open}
        onOpenChange={setOpen}
        onConfirm={() => {
          setDeleted(true);
          setOpen(false);
        }}
        title="Delete media-transcoder?"
        confirmLabel="Delete project"
        cancelLabel="Keep it"
      >
        This removes 214 deployments, 3 domains and every environment variable. It cannot be undone.
      </AlertDialog>
    </div>
  );
}
