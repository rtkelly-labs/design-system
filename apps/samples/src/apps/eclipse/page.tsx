import { Button } from '@rtkelly-labs/design-system';
import { FrontPage, LEDE } from '../front/Front';
import { Title } from '../front/Title';
import { Light } from './Light';

/** A front page that is one screen: the words on a dark disc, with the light behind it off to one side. */
export default function EclipsePage({ title }: { title?: string }) {
  return (
    <FrontPage path="/eclipse/" places="/docs-home/">
      {/* `--disc` is how wide the disc is. All else is a share of it, so the words are always inside. */}
      <main id="main-content" className="relative isolate flex h-[max(38rem,calc(100svh-3.5rem))] items-center justify-center overflow-hidden [--disc:118vw] sm:[--disc:92vw] sm:landscape:h-[max(26rem,calc(100svh-3.5rem))] sm:landscape:items-start sm:landscape:justify-start sm:landscape:[--disc:max(29rem,calc(112svh-3.9rem))]">
        <div className="relative flex size-(--disc) shrink-0 flex-col items-start justify-center pb-[calc(var(--disc)*0.03)] pl-[calc(var(--disc)*0.15)] sm:landscape:mt-[calc(var(--disc)*0.04)] sm:landscape:ml-[calc(var(--disc)*0.04)]">
          <Light className="absolute inset-0 -z-10 size-full" />
          <Title className="w-[calc(var(--disc)*0.71)] [--tall:calc(var(--disc)*0.43)]">{title}</Title>
          <div className="mt-[calc(var(--disc)*0.04)] flex flex-row-reverse flex-wrap items-center justify-end gap-x-7 gap-y-4">
            <p className="m-0 max-w-[calc(var(--disc)*0.62)] text-xl leading-snug text-balance">{LEDE}</p>
            <Button href="/docs-home/#docs" variant="primary" weight="strong" size="lg">Get started</Button>
          </div>
        </div>
      </main>
    </FrontPage>
  );
}
