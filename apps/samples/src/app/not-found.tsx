import { Button, EmptyState, ShellPage } from '@rtkelly-labs/design-system';

export default function NotFound() {
  return (
    <ShellPage id="main-content" title="No such sample">
      <EmptyState
        title="404: NOTHING HERE"
        description="Every page here is built ahead of time, so this one has never existed."
        action={
          <Button href="/" variant="primary" bracketed>
            ALL SAMPLES
          </Button>
        }
      />
    </ShellPage>
  );
}
