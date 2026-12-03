import type { Metadata } from 'next';
import { Button } from '@rtkelly-labs/design-system';

export const metadata: Metadata = {
  title: 'Hello',
};

/**
 * Hello, world: one page, built from the package as a consumer installs it. It
 * proves the whole path (the packed tarball, the stylesheet, the theme init
 * script, a server-rendered component) before any sample depends on it.
 */
export default function Index() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 pt-16 pb-16 md:px-6">
      <h1 className="font-display text-4xl font-extrabold uppercase">Hello, world</h1>
      <p className="mt-2 mb-8 text-content-secondary">
        Rendered with <code>@rtkelly-labs/design-system</code>, installed from the tarball npm would serve.
      </p>
      <Button href="https://github.com/rtkelly-labs/design-system" variant="primary" bracketed>
        THE DESIGN SYSTEM
      </Button>
    </main>
  );
}
