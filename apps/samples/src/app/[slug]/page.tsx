import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SAMPLES } from '@/samples/registry';
import { SampleBar } from '@/samples/SampleBar';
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

/** A sample, full page. The only furniture is the bar, and `?embed=1` hides that too. */
export default async function Page({ params }: Params) {
  const { slug } = await params;
  const sample = SAMPLES.find((s) => s.slug === slug);
  if (!sample) notFound();
  return (
    <div
      className={
        sample.fullHeight
          ? 'flex h-dvh flex-col overflow-hidden bg-surface-base text-content-primary print:block print:h-auto'
          : 'min-h-screen bg-surface-base text-content-primary'
      }
    >
      <SampleBar title={sample.title} />
      {sample.fullHeight ? (
        <div className="min-h-0 flex-1 print:block">
          <SamplePage slug={sample.slug} />
        </div>
      ) : (
        <SamplePage slug={sample.slug} />
      )}
    </div>
  );
}
