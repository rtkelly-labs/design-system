import { cn, CodeBlock, DocPager, FlowDiagram, Prose, TableOfContents, Tag } from '@rtkelly-labs/design-system';
import { CLEAR, Horizon } from './Horizon';
import { EARLIER, LATEST } from './posts';

const CONTENTS = [
  { id: 'nothing-was-louder', title: 'Nothing was louder', depth: 2 },
  { id: 'two-jobs', title: 'Two jobs worth keeping', depth: 2 },
  { id: 'the-question', title: 'One question for each', depth: 2 },
  { id: 'what-it-cost', title: 'What it cost', depth: 2 },
];

/**
 * A post. The title is set once, on the drawing: a banner that repeats the
 * title above the title spends the first screen saying it twice.
 */
export default function BlogPostPage() {
  return (
    <main id="main-content">
      <article>
        <Horizon
          sun="side"
          title={(
            <h1 className={cn('mt-0 -mb-[0.03em] max-w-[14ch] font-display text-4xl leading-[0.95] font-black uppercase sm:text-6xl lg:text-7xl', CLEAR)}>
              {LATEST.title}
            </h1>
          )}
        >
          <p className="m-0 text-content-secondary">{LATEST.date}, {LATEST.minutes} min read</p>
        </Horizon>

        <div className="grid gap-x-16 px-6 py-10 lg:grid-cols-[minmax(0,68ch)_14rem] lg:px-24 lg:py-14">
          <div className="min-w-0">
            <Prose className="text-lg">
              <p>{LATEST.summary}</p>
              <h2 id="nothing-was-louder">Nothing was louder</h2>
              <p>
                The page title was in capitals. So was the heading under it, the title of each card, every button, every tab and the
                label on every field. Each had been added on its own, for a good reason, and together they cancelled out.
              </p>
              <p>
                Capitals are volume. When everything on a page is at the same volume, the reader has to find the first thing to read
                for themselves.
              </p>
              <h2 id="two-jobs">Two jobs worth keeping</h2>
              <p>
                The first is a <strong>statement</strong>: the one title of a page, set large. The second is a <strong>stamp</strong>:
                a short word that is recognised and not read, such as a status or the heading of a column.
              </p>
              <h2 id="the-question">One question for each</h2>
              <p>Every use was put through the same question, in this order.</p>
              <div className="not-prose my-8">
                <FlowDiagram
                  label="Deciding on capitals"
                  rows={[
                    { nodes: [{ label: 'The page title?' }, { label: 'Statement', tone: 'accent' }] },
                    { nodes: [{ label: 'A fixed word?' }, { label: 'Stamp', tone: 'accent' }] },
                    { nodes: [{ label: 'Read or chosen?' }, { label: 'Sentence case' }] },
                  ]}
                />
              </div>
              <p>
                A test now lists every place that is allowed them and which of the two it is. A new one fails with a prompt to decide:
              </p>
              <CodeBlock title="caps.test.ts">{"'PageTitle.tsx': [1, 'statement', 'the page title'],\n'Tag.tsx':       [1, 'stamp', 'a tag'],"}</CodeBlock>
              <h2 id="what-it-cost">What it cost</h2>
              <p>
                The system is calmer, and a little less recognisable in a small crop. A whole page is more so, because the one line that
                is still shouting is the one that should be.
              </p>
            </Prose>
            <div className="mt-10 flex flex-wrap gap-2">{LATEST.topics.map((topic) => <Tag key={topic} text={topic} />)}</div>
            <DocPager className="mt-10" prev={{ label: EARLIER[0]!.title, href: '/blog/' }} next={{ label: 'All writing', href: '/blog/' }} />
          </div>
          <aside className="max-lg:hidden">
            <div className="sticky top-10"><TableOfContents toc={CONTENTS} /></div>
          </aside>
        </div>
      </article>
    </main>
  );
}
