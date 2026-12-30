import { CodeBlock } from '@rtkelly-labs/design-system';
import { FrontPage, Hero, PlaceSection, SampleLinks } from '../front/Front';
import { PLACES } from '../front/places';
import { Cube, CubeMark } from './Cube';
import { Parts } from './Parts';

const [DOCS, COMPONENTS, EXAMPLES] = PLACES;

const STEPS = [
  { title: 'Install', file: 'Terminal', language: 'bash', code: 'pnpm add @rtkelly-labs/design-system' },
  { title: 'Import', file: 'app/globals.css', language: 'css', code: '@import "@rtkelly-labs/design-system/styles.css";' },
  { title: 'Use', file: 'app/page.tsx', language: 'tsx', code: '<Button variant="primary">Save changes</Button>' },
] as const;

/** A front page with exactly three ways in, and one object that holds all of them. */
export default function ThreeSidesPage({ title }: { title?: string }) {
  return (
    <FrontPage path="/three-sides/">
      <main id="main-content">
        <Hero title={title} start="#docs" className="lg:w-[33vw]">
          <Cube className="mt-[6vw] ml-4 h-[128vw] [--vw:680px] sm:ml-8 lg:absolute lg:top-0 lg:left-[39.5vw] lg:mt-[-12.5vw] lg:ml-0 lg:h-auto lg:[--vw:1290px]" />
        </Hero>

        <PlaceSection place={DOCS} mark={<CubeMark side={0} />}>
          <ol className="m-0 grid list-none gap-x-10 gap-y-12 p-0 lg:grid-cols-3">
            {STEPS.map(({ title, file, language, code }) => (
              <li key={title} className="min-w-0 border-t-2 border-accent-primary pt-3">
                <h3 className="m-0 text-xl font-bold">{title}</h3>
                <CodeBlock language={language} title={file}><code>{code}</code></CodeBlock>
              </li>
            ))}
          </ol>
        </PlaceSection>

        <PlaceSection place={COMPONENTS} mark={<CubeMark side={1} />}>
          <Parts />
        </PlaceSection>

        <PlaceSection place={EXAMPLES} mark={<CubeMark side={2} />}>
          <SampleLinks slugs={['inbox', 'kanban', 'calendar', 'editor', 'observability', 'spiral']} className="text-2xl leading-tight sm:text-3xl" />
        </PlaceSection>
      </main>
    </FrontPage>
  );
}
