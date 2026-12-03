import type { Metadata } from 'next';
import Link from 'next/link';
import { SAMPLES } from '@/samples/registry';

export const metadata: Metadata = {
  title: 'Samples',
};

/** Every sample, one card each, opening full-page. */
export default function Index() {
  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-6">
      <h1 className="font-display text-4xl font-extrabold uppercase">Design system samples</h1>
      <p className="mt-2 mb-8 max-w-3xl text-content-secondary">
        Whole product pages built on <code>@rtkelly-labs/design-system</code>. Local samples are code in this repo;
        package samples are compositions the package exports.
      </p>
      <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2">
        {SAMPLES.map((sample) => (
          <li key={sample.slug} className="flex flex-col border-2 border-edge-strong bg-surface-raised shadow-hard-md">
            <Link
              href={`/${sample.slug}/`}
              className="flex flex-1 flex-col gap-3 p-5 text-content-primary no-underline hover:text-accent-primary"
            >
              <span className="font-display text-2xl font-extrabold uppercase">{sample.title}</span>
              <span className="text-content-secondary">{sample.lede}</span>
              <span className="font-mono text-xs text-content-muted">{sample.source}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
