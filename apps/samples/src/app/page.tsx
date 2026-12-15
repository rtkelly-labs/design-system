import type { Metadata } from 'next';
import Link from 'next/link';
import { SAMPLES, SAMPLE_GROUPS } from '@/samples/registry';

export const metadata: Metadata = {
  title: 'Samples',
};

/** Every sample, grouped by what it is for, one card each, opening full-page. */
export default function Index() {
  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-6">
      <h1 className="font-display text-4xl font-extrabold uppercase">Design system samples</h1>
      <p className="mt-2 mb-8 max-w-3xl text-content-secondary">
        Product pages built on <code>@rtkelly-labs/design-system</code>, the tiers underneath them, cards that state one
        design choice each, and, while an A/B comparison is open, the proposals it compares.
      </p>
      {SAMPLE_GROUPS.filter((group) => SAMPLES.some((sample) => sample.group === group.id)).map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`} className="mb-12">
          <h2 id={`group-${group.id}`} className="font-display text-2xl font-extrabold uppercase">
            {group.title}
          </h2>
          <p className="mt-1 mb-5 max-w-3xl text-content-secondary">{group.lede}</p>
          <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2">
            {SAMPLES.filter((sample) => sample.group === group.id).map((sample) => (
              <li
                key={sample.slug}
                className="flex flex-col border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised strong:shadow-hard-md"
              >
                <Link
                  href={`/${sample.slug}/`}
                  className="flex flex-1 flex-col gap-3 p-5 text-content-primary no-underline hover:text-accent-primary"
                >
                  <span className="font-display text-xl font-extrabold uppercase">{sample.title}</span>
                  <span className="text-content-secondary">{sample.lede}</span>
                  <span className="font-mono text-xs text-content-muted">{sample.source}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
