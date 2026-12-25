'use client';

import { Button } from '@rtkelly-labs/design-system';

export default function ButtonVariants() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button>View logs</Button>
      <Button variant="secondary">Preview</Button>
      <Button variant="primary">Deploy</Button>
      <Button variant="tertiary">Tag release</Button>
      <Button variant="inverse">Pin</Button>
      <Button variant="danger">Roll back</Button>
    </div>
  );
}
