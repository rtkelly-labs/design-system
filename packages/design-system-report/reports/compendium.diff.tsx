/**
 * What changed between two compendiums, as a document: each entry that looks different, before and
 * after. `scripts/compendium-diff.mjs` compares them and renders this with the result as its props.
 */

import type { CompendiumDiff, EntryChange, UnitChange } from './compendium.compare';

export interface CompendiumDiffProps extends CompendiumDiff {
  /** What the two sides are: a commit, a version or a file. */
  before: string;
  after: string;
}

/** A cell wider than this has no room beside its other half, so the two go one above the other. */
const HALF = 350;
const WORD = { changed: '', added: 'New', removed: 'Removed' };
const pages = (list: number[]) => `page${list.length > 1 ? 's' : ''} ${list.join(', ')}`;
/** Two lists without what they start and end with alike. */
function difference(before: string[], after: string[]) {
  let start = 0;
  while (start < before.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < Math.min(before.length, after.length) - start && before.at(-1 - end) === after.at(-1 - end)) end += 1;
  return { before: before.slice(start, before.length - end), after: after.slice(start, after.length - end) };
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function where({ pages: { before, after } }: EntryChange) {
  if (after.length === 0) return `was on ${pages(before)}`;
  if (before.length === 0 || before.join() === after.join()) return pages(after);
  return `${pages(after)}, was ${before.join(', ')}`;
}

function Side({ label, src, unit }: { label: string; src?: string; unit: UnitChange }) {
  return (
    <figure className="m-0 min-w-0 break-inside-avoid">
      <figcaption className="type-label pb-1 text-content-secondary">{label}</figcaption>
      {src ? (
        <img src={src} alt={`${unit.name}, ${unit.detail || 'the page'}, ${label.toLowerCase()}`} width={unit.width} className="block h-auto max-h-[225mm] max-w-full object-contain object-left-top" />
      ) : (
        <p className="type-note m-0 border border-dashed border-edge-default p-3 text-content-secondary">{label === 'Before' ? 'Not there' : 'Gone'}</p>
      )}
    </figure>
  );
}

function Entry({ entry }: { entry: EntryChange }) {
  return (
    <section id={`diff-${entry.name}`} className="flex flex-col gap-4">
      <div className="flex break-after-avoid items-end justify-between gap-4 border-b-2 border-edge-strong pb-1">
        <h2 className="m-0 font-display text-2xl font-bold leading-none">{entry.name}</h2>
        <span className="type-label text-content-secondary">{[WORD[entry.kind], where(entry)].filter(Boolean).join(' · ')}</span>
      </div>
      {entry.units.map((unit) => (
        <div key={unit.key} className="flex break-inside-avoid flex-col gap-1">
          {unit.detail && <h3 className="type-note m-0 font-bold text-content-primary">{unit.detail}</h3>}
          {/* An entry that is all new or all gone says so in its heading, and has one side to show. */}
          <div className={unit.width > HALF || entry.kind !== 'changed' ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
            {entry.kind !== 'added' && <Side label="Before" src={unit.before} unit={unit} />}
            {entry.kind !== 'removed' && <Side label="After" src={unit.after} unit={unit} />}
          </div>
        </div>
      ))}
    </section>
  );
}

export default function CompendiumDiffReport({ before, after, entries, compared, markupOnly, order }: CompendiumDiffProps) {
  return (
    <main className="mx-auto flex w-full max-w-[182mm] flex-col gap-8 bg-surface-base font-sans text-content-primary">
      <header className="flex flex-col gap-3">
        <h1 className="m-0 font-display text-[2.5rem] font-bold uppercase leading-none tracking-tight">Compendium changes</h1>
        <p className="m-0 text-sm text-content-secondary">
          From <strong className="text-content-primary">{before}</strong> to <strong className="text-content-primary">{after}</strong>.{' '}
          {entries.length === 0 ? `All ${compared} entries look the same.` : `${entries.length} of ${plural(compared, 'entry looks', 'entries look')} different.`}
        </p>
      </header>
      {order && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 font-display text-lg font-bold">Order of the sections</h2>
          {(['before', 'after'] as const).map((side) => (
            <p key={side} className="type-note m-0">
              <strong>{side === 'before' ? 'Before: ' : 'After: '}</strong>
              {difference(order.before, order.after)[side].join(', ') || 'none of them'}
            </p>
          ))}
        </section>
      )}
      {entries.length > 0 && (
        <nav aria-label="Changed entries" className="columns-3 gap-6">
          {entries.map((entry) => (
            <a key={entry.name} href={`#diff-${entry.name}`} className="type-note flex break-inside-avoid justify-between gap-2 border-t border-edge-default py-1 text-content-primary">
              <span>{entry.name}</span>
              <span className="text-content-secondary">{WORD[entry.kind] || `${entry.units.length} of ${entry.cells}`}</span>
            </a>
          ))}
        </nav>
      )}
      {markupOnly.length > 0 && <p className="type-note m-0 text-content-secondary">Different markup, drawn the same: {markupOnly.join(', ')}.</p>}
      {entries.map((entry) => (
        <Entry key={entry.name} entry={entry} />
      ))}
    </main>
  );
}
