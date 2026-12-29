import { DRAWINGS, MARKS, type Mark } from '@/data/drawings';
import { CATALOGUE } from '@/lib/docs-data';

const unknown = Object.keys(DRAWINGS).filter((name) => !CATALOGUE.some((entry) => entry.name === name));
if (unknown.length) throw new Error(`src/data/drawings.ts draws ${unknown.join(', ')}, which the catalogue does not have`);

/** The small drawing of a catalogue entry, or nothing for one that is not drawn yet. */
export function Thumbnail({ name }: { name: string }) {
  const drawing = DRAWINGS[name];
  if (!drawing) return null;
  return (
    <svg viewBox="0 0 104 78" width={104} height={78} aria-hidden="true" className="shrink-0 border border-edge-subtle bg-surface-base">
      {(Object.keys(MARKS) as Mark[]).map((mark) => (drawing[mark] ? <path key={mark} d={drawing[mark]} className={MARKS[mark]} /> : null))}
    </svg>
  );
}
