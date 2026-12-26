'use client';

import { Button } from '@rtkelly-labs/design-system';

export default function BracketedButtons() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button type="submit" variant="primary" bracketed>
        Create token
      </Button>
      <Button variant="tertiary" bracketed>
        Revoke all tokens
      </Button>
    </div>
  );
}
