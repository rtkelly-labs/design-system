import { Button, EmptyState } from '@rtkelly-labs/design-system';

export default function NotFound() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-24">
      <EmptyState
        title="404: NO SUCH SAMPLE"
        description="Every page here is built ahead of time, so this one has never existed."
        action={
          <Button href="/" variant="primary" bracketed>
            ALL SAMPLES
          </Button>
        }
      />
    </main>
  );
}
