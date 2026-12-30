import { FrontPage, LEDE, PlaceSection, SampleLinks } from '../front/Front';
import { PLACES } from '../front/places';
import { Title } from '../front/Title';
import { ComponentIndex } from './ComponentIndex';
import { GUIDES } from './contents';
import { Swell } from './Swell';

const [DOCS, COMPONENTS, EXAMPLES] = PLACES;

/** Squares that grow towards the name of a place. */
const SQUARES = (
  <span aria-hidden="true" className="flex shrink-0 items-center gap-2 *:bg-current sm:gap-3">
    <span className="size-2 sm:size-3" />
    <span className="size-5 sm:size-8" />
    <span className="size-9 sm:size-14" />
  </span>
);

/** The front page of the documentation: a grid of squares that leads to three places, and then the places. */
export default function DocsHomePage({ title }: { title?: string }) {
  return (
    <FrontPage path="/docs-home/">
      <main id="main-content" className="@container">
        {/* 1em is a cell of the grid: a fourteenth of the page, or less, so that seven rows fit the window. The rows are always whole. */}
        <div className="relative text-[length:calc(100cqw/6)] [--room:calc(100svh-5.75rem)] sm:h-[clamp(7em,round(down,var(--room),1em),9em)] sm:text-[length:min(100cqw/14,max(92px,var(--room)/7))]">
          <div className="pointer-events-none relative z-10 flex flex-col gap-5 px-4 pt-10 pb-8 sm:w-[5em] sm:gap-[0.25em] sm:pt-[0.4em] sm:pr-0 sm:pb-0 sm:pl-8 lg:pl-14">
            <Title className="[--tall:66cqw] sm:mr-[0.25em] sm:[--tall:58cqw]">{title}</Title>
            <p className="m-0 text-xl leading-snug text-balance sm:text-[length:max(1rem,0.215em)]">{LEDE}</p>
          </div>
          <Swell />
        </div>

        <PlaceSection place={DOCS} mark={SQUARES} className={DOCS.text}>
          <div className="grid gap-x-10 gap-y-12 lg:grid-cols-3">
            {GUIDES.map(({ group, pages }) => (
              <section key={group} aria-label={group}>
                <h3 className="m-0 border-b-2 border-accent-primary pb-2 text-xl font-bold">{group}</h3>
                <ul className="m-0 list-none p-0">
                  {pages.map((page) => (
                    <li key={page} className="border-b border-edge-default py-4">
                      <a href="#docs" className="text-lg font-bold text-content-primary decoration-accent-primary decoration-2 underline-offset-4 hover:underline">{page}</a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </PlaceSection>

        <PlaceSection place={COMPONENTS} mark={SQUARES} className={COMPONENTS.text}>
          <ComponentIndex />
        </PlaceSection>

        <PlaceSection place={EXAMPLES} mark={SQUARES} className={EXAMPLES.text}>
          <SampleLinks
            slugs={['landing-page', 'inbox', 'editor', 'calendar', 'kanban', 'settings', 'observability', 'pull-request', 'blog']}
            className="text-xl"
          />
        </PlaceSection>
      </main>
    </FrontPage>
  );
}
