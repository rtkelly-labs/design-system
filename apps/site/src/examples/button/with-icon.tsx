'use client';

import { Button, DownloadIcon, GitBranchIcon, RocketIcon } from '@rtkelly-labs/design-system';

export default function ButtonWithIcon() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="primary">
        <RocketIcon size="md" /> Promote
      </Button>
      <Button variant="secondary">
        <GitBranchIcon size="md" /> New branch
      </Button>
      {/* Icon-only: the label moves to aria-label, since there is no text. */}
      <Button size="icon" aria-label="Download build log">
        <DownloadIcon size="sm" />
      </Button>
    </div>
  );
}
