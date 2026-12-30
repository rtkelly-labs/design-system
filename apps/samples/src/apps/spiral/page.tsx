import { cn } from '@rtkelly-labs/design-system';
import { FrontPage, GUTTER, Hero } from '../front/Front';
import { PLACES } from '../front/places';
import { Spiral } from './Spiral';

/** A front page that is one picture: the three accents wound into a spiral, too big for the page. */
export default function SpiralPage({ title }: { title?: string }) {
  return (
    <FrontPage path="/spiral/" places="/docs-home/">
      <main id="main-content">
        <Hero title={title} start="/docs-home/#docs" className="lg:w-[min(36vw,56rem)]">
          <Spiral className="mt-[14vw] -mb-[36vw] w-[125vw] lg:absolute lg:top-[58%] lg:left-[80.5%] lg:mt-0 lg:mb-0 lg:w-[min(76vw,112rem)] lg:-translate-1/2" />
        </Hero>
        <nav aria-label="Ways in" className="grid border-t-2 border-edge-strong sm:grid-cols-3">
          {PLACES.map(({ id, title, block }) => (
            <a
              key={id}
              href={`/docs-home/#${id}`}
              className={cn(GUTTER, 'py-8 font-display text-3xl font-bold no-underline underline-offset-4 hover:underline focus-visible:-outline-offset-4 lg:py-12 lg:text-4xl xl:text-5xl not-first:border-edge-strong max-sm:not-first:border-t-2 sm:not-first:border-l-2', block)}
            >
              {title}
            </a>
          ))}
        </nav>
      </main>
    </FrontPage>
  );
}
