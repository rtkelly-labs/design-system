'use client';

import { useState, type ReactNode } from 'react';
import { Thumbnail } from '@/components/docs/Thumbnail';
import { linkTo, placeOf, type Example } from '@/lib/charts/examples';
import { SAYS, SHAPES, TREE, type Leaf, type Option, type Says, type Shape } from '@/lib/charts/tree';

/** The kinds of data somebody starts from, and how the rows of each can be laid out. */
const KINDS: readonly { name: string; shapes: readonly Shape[] }[] = [
  { name: 'Numbers', shapes: ['figure', 'numbers'] },
  { name: 'Names and numbers', shapes: ['names', 'grid', 'repeats'] },
  { name: 'Time', shapes: ['time', 'readings', 'events'] },
  { name: 'Links', shapes: ['links'] },
  { name: 'Places', shapes: ['places'] },
];

function countOf(leaf: Leaf, shape: Shape, i: number) {
  const { upTo } = leaf.branches[i]!;
  const words = shape === 'time' ? 'lines' : leaf.count;
  if (leaf.branches.length === 1) return undefined;
  return upTo === Infinity ? `More than ${leaf.branches[i - 1]!.upTo} ${words}` : upTo === 1 ? 'One line' : `Up to ${upTo} ${words}`;
}

/** What a chart looks like, and a link that opens it in the tool. One the package does not have is an empty frame. */
function Picture({ option, example }: { option: Option; example?: Example }) {
  const drawn = (
    <>
      {option.chart ? <Thumbnail name={option.chart} className="h-12 w-16 shrink-0 border border-edge-default" /> : <span aria-hidden className="h-12 w-16 shrink-0 border border-dashed border-edge-default bg-surface-base" />}
      <span className={`type-note text-content-primary ${example ? 'underline underline-offset-2' : ''}`}>{option.name}{option.chart ? null : <span className="block text-content-secondary">Not built yet</span>}</span>
    </>
  );
  const row = 'flex items-start gap-3 md:flex-col md:items-center md:gap-1 md:text-center';
  return <li className="m-0 p-0">{example ? <a href={linkTo(example)} className={`${row} hover:bg-surface-raised`}>{drawn}</a> : <span className={row}>{drawn}</span>}</li>;
}

const Node = ({ children }: { children: ReactNode }) => <p className="relative m-0 border border-edge-strong bg-surface-base px-3 py-2 text-center type-label text-content-primary">{children}</p>;
/** The line from a parent, which runs as far as its first and last child. */
const Branches = ({ children }: { children: ReactNode }) => <ul className="m-0 flex list-none flex-col p-0 pl-4 md:flex-row md:justify-center md:pl-0">{children}</ul>;
const BRANCH = 'relative m-0 flex min-w-0 flex-1 flex-col border-l border-edge-default py-3 pl-4 last:border-l-transparent md:items-center md:border-l-0 md:px-1.5 md:py-0 md:pt-6 '
  // On a phone each child hangs off one line down the side. With room, off one line across the top.
  + 'before:absolute before:top-8 before:left-0 before:w-4 before:border-t before:border-edge-default md:before:inset-x-0 md:before:top-0 md:before:w-auto md:first:before:left-1/2 md:last:before:right-1/2 '
  + 'after:absolute after:top-0 after:-left-px after:h-8 after:border-l after:border-edge-default md:after:left-1/2 md:after:h-6';

/** The whole tree, one kind of data at a time, from the data the tool uses. */
export function ChartTree({ examples }: { examples: Readonly<Record<string, Example>> }) {
  const [at, setAt] = useState(KINDS[1]!.name);
  const { name, shapes } = KINDS.find((kind) => kind.name === at)!;
  return (
    <div className="not-prose my-6">
      <div role="group" aria-label="Kind of data" className="flex flex-wrap gap-2">
        {KINDS.map((kind) => (
          <button key={kind.name} type="button" aria-pressed={kind.name === at} onClick={() => setAt(kind.name)}
            className="min-h-11 cursor-pointer border border-edge-default bg-surface-base px-4 type-label text-content-primary hover:border-edge-strong aria-pressed:border-accent-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse">{kind.name}</button>
        ))}
      </div>
      <div role="region" aria-label={`Charts for ${name.toLowerCase()}`} className="mt-6">
        <div className="mx-auto md:w-fit"><Node>{name}</Node></div>
        <span aria-hidden className="mx-auto hidden h-6 border-l border-edge-default md:block md:w-px" />
        <Branches>{shapes.map((shape) => {
          const leaves = Object.entries(TREE[shape]) as [Says, Leaf][];
          return (
            <li key={shape} style={{ flexGrow: leaves.length }} className={BRANCH}>
              <Node>{SHAPES[shape]}</Node>
              <span aria-hidden className="hidden h-6 border-l border-edge-default md:block" />
              <div className="w-full"><Branches>{leaves.map(([says, leaf]) => (
                <li key={says} className={BRANCH}>
                  <p className="m-0 type-label text-content-secondary md:text-center">{SAYS[says].ask}</p>
                  {leaf.branches.map((branch, i) => (
                    <div key={branch.upTo} className="mt-4 w-full">
                      {countOf(leaf, shape, i) ? <p className="m-0 mb-2 border-t border-edge-subtle pt-2 type-note text-content-secondary md:text-center">{countOf(leaf, shape, i)}</p> : null}
                      <ul className="m-0 grid list-none gap-3 p-0">{branch.options.map((option) => <Picture key={option.name} option={option} example={examples[placeOf(shape, says, branch.upTo, option.name)]} />)}</ul>
                    </div>
                  ))}
                </li>
              ))}</Branches></div>
            </li>
          );
        })}</Branches>
      </div>
    </div>
  );
}
