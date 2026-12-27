import { cn, Prose } from '@rtkelly-labs/design-system';
import { CODE } from './colours';
import Examples from './examples.mdx';

/** What each colour is for, in the colour itself. */
const KEY = [
  ['Keyword', 'text-syntax-keyword'],
  ['String', 'text-syntax-string'],
  ['Number, constant', 'text-syntax-constant'],
  ['Function', 'text-syntax-function'],
  ['Type', 'text-syntax-type'],
  ['Comment', 'text-syntax-comment'],
  ['Punctuation', 'text-syntax-punctuation'],
  ['Everything else', 'text-content-primary'],
] as const;

/** The code colours on real grammars: the same map and the same build step a post uses. */
export default function CodeExamples() {
  return (
    <main id="main-content" className="px-4 py-10 sm:px-8 lg:px-12">
      <h1 className="m-0 font-display text-4xl font-black uppercase sm:text-5xl">Code in many languages</h1>
      <ul aria-label="What each colour is for" className="mt-6 mb-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 font-mono text-sm">
        {KEY.map(([name, ink]) => <li key={name} className={ink}>{name}</li>)}
      </ul>
      <Prose className={cn('mt-4 max-w-none', CODE)}>
        <Examples />
      </Prose>
    </main>
  );
}
