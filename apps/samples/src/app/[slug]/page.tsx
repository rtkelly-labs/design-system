import type { Metadata } from 'next';
import { cn } from '@rtkelly-labs/design-system';
import { notFound } from 'next/navigation';
import { SAMPLES } from '@/samples/registry';
import { SamplePage } from '@/samples';

export const dynamicParams = false;

export function generateStaticParams() {
  return SAMPLES.map((sample) => ({ slug: sample.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const sample = SAMPLES.find((s) => s.slug === slug);
  return sample ? { title: sample.title, description: sample.lede } : {};
}

/**
 * A sample, full page, under a bar with its title. The bar and not the bare
 * icon, because a sample is a whole page of its own and leaves the corner no
 * margin. One that does leave it (`bare`) has the bar on a narrow window only, or never.
 * `?embed=1` hides the bar, and gives the scrolling back to the document.
 */
export default async function Page({ params }: Params) {
  const { slug } = await params;
  const sample = SAMPLES.find((s) => s.slug === slug);
  if (!sample) notFound();
  return (
    <div
      // Keyed, so each sample starts at its top rather than where the last one was left.
      key={sample.slug}
      data-chrome={sample.bare ? 'icon' : 'bar'}
      className={
        'flex h-full flex-col overflow-hidden bg-surface-base text-content-primary print:block print:h-auto print:overflow-visible '
        + (sample.fullHeight
          ? '[[data-embed]_&]:h-dvh'
          : '[[data-embed]_&]:block [[data-embed]_&]:h-auto [[data-embed]_&]:min-h-screen [[data-embed]_&]:overflow-visible')
      }
    >
      <div className={cn('flex h-14 shrink-0 items-center border-b strong:border-b-2 border-edge-default strong:border-edge-strong pr-6 pl-18 print:hidden [[data-embed]_&]:hidden', sample.bare === 'wide' && 'lg:hidden', sample.bare === 'always' && 'hidden')}>
        <span className="truncate font-display text-xl font-bold">{sample.heading ?? sample.title}</span>
      </div>
      {/* The scroller is under the bar, not round it: the corner control stays put, and the sample must not pass beneath it. */}
      <div
        className={
          sample.fullHeight
            ? 'min-h-0 flex-1 print:block'
            : 'min-h-0 flex-1 overflow-y-auto print:overflow-visible [[data-embed]_&]:overflow-visible'
        }
      >
        <SamplePage slug={sample.slug} />
      </div>
    </div>
  );
}
