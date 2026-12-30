import { Button } from '@rtkelly-labs/design-system';
import { FrontPage, LEDE } from '../front/Front';
import { STANDING, Title } from '../front/Title';
import { Sunset } from './Sunset';

/** A front page that is one screen, drawn in level lines and nothing else. They stop short of the words. */
export default function LinesPage({ title }: { title?: string }) {
  return (
    <FrontPage path="/lines/" places="/docs-home/">
      {/* `--sun` is its radius. In a wide window the sun stands beside the title, and otherwise under it. */}
      <main id="main-content" className="relative isolate h-[max(40rem,calc(100svh-3.5rem))] overflow-hidden px-4 [--across:58%] [--horizon:68%] [--sun:min(44vw,24svh)] sm:px-8 sm:landscape:h-[max(26rem,calc(100svh-3.5rem))] sm:landscape:[--across:calc(45vw+3rem+var(--sun))] sm:landscape:[--horizon:60%] sm:landscape:[--sun:max(9.5rem,calc(36.8svh-1.3rem))] lg:px-14">
        <Sunset className="absolute top-(--horizon) left-(--across) -z-10 w-[calc(var(--sun)*12.21)] -translate-x-1/2 -translate-y-[66.13%]" />
        <div className="relative pt-10 [--tall:min(58vw,29svh)] sm:landscape:flex sm:landscape:h-(--horizon) sm:landscape:w-[45vw] sm:landscape:flex-col sm:landscape:justify-end sm:landscape:pt-0 sm:landscape:pb-[3.6svh] sm:landscape:[--tall:46svh]">
          {/* The same words underneath, with a thick edge of the ground's colour, keep the lines away. */}
          <div className="relative">
            <Title drawn className="absolute inset-x-0 bottom-0" textClassName={`${STANDING} text-surface-base [-webkit-text-stroke:min(7vw,2.75rem)_var(--ds-surface-base)] [stroke-linejoin:round]`}>{title}</Title>
            <Title className="relative" textClassName={STANDING}>{title}</Title>
          </div>
        </div>
        <div className="absolute bottom-8 left-0 bg-surface-base py-5 pr-6 pl-4 sm:pl-8 sm:landscape:top-[calc(var(--horizon)+9svh)] sm:landscape:bottom-auto lg:pr-10 lg:pl-14">
          <p className="mt-0 mb-5 text-xl leading-snug text-balance max-sm:max-w-56">{LEDE}</p>
          <Button href="/docs-home/#docs" variant="primary" weight="strong" size="lg">Get started</Button>
        </div>
      </main>
    </FrontPage>
  );
}
