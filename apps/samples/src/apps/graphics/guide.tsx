import { cn, Prose, TableOfContents } from '@rtkelly-labs/design-system';
import { CODE } from '@/apps/code/colours';
import Guide, { toc } from './guide.mdx';

/** The written way through: which kind of graphic to make, how, and what goes wrong. */
export default function GraphicsGuide() {
  return (
    <main id="main-content" className="grid grid-cols-1 gap-x-16 px-6 py-10 lg:grid-cols-[minmax(0,68ch)_14rem] lg:px-12">
      <div className="min-w-0">
        <h1 className="m-0 font-display text-4xl font-black sm:text-5xl">Making graphics</h1>
        <Prose className={cn('mt-6 text-lg', CODE)}>
          <Guide />
        </Prose>
      </div>
      <aside className="max-lg:hidden">
        <div className="sticky top-10"><TableOfContents toc={toc} /></div>
      </aside>
    </main>
  );
}
