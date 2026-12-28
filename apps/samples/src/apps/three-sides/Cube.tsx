import { Children } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@rtkelly-labs/design-system';

/** The three places, in the order their faces are drawn. On paper the inks are stepped, full on top. */
export const SIDES = [
  { id: 'docs', title: 'Docs', fill: 'bg-accent-primary', ink: 'fill-accent-primary', words: 'text-content-inverse', rule: 'border-accent-primary' },
  { id: 'components', title: 'Components', fill: 'bg-accent-secondary sketch:bg-accent-secondary/55', ink: 'fill-accent-secondary sketch:fill-accent-secondary/55', words: 'midnight:text-content-inverse sketch:text-content-primary', rule: 'border-accent-secondary' },
  { id: 'examples', title: 'Examples', fill: 'bg-accent-tertiary sketch:bg-accent-tertiary/25', ink: 'fill-accent-tertiary sketch:fill-accent-tertiary/25', words: 'midnight:text-content-inverse sketch:text-content-primary', rule: 'border-accent-tertiary' },
] as const;

/** Where each face hangs on a cube of edge 500, and how it is sheared to lie there. 433 is half its width. */
const HANG = [
  'top-[250px] left-0 [transform:matrix(0.866,-0.5,0.866,0.5,0,0)]',
  'top-[250px] left-0 [transform:matrix(0.866,0.5,0,1,0,0)]',
  'top-[500px] left-[433px] [transform:matrix(0.866,-0.5,0,1,0,0)]',
];

/**
 * One cube that is the page's index: each face is a link, and carries one of `children` on a panel
 * that lifts when the link is pointed at. It is drawn at one size and scaled whole, so a component
 * keeps its proportions; `--vw` is the width of window at which that scale is 1.
 */
export function Cube({ children, className }: { children: ReactNode; className?: string }) {
  const panels = Children.toArray(children);
  return (
    <nav aria-label="Places" className={cn('[--scale:tan(atan2(100vw,var(--vw)))]', className)}>
      <div className="relative h-[1000px] w-[866px] origin-top-left scale-[var(--scale)]">
        {SIDES.map(({ id, title, fill, words }, side) => (
          <div
            key={id}
            className={cn('group/face absolute flex size-[500px] origin-top-left flex-col gap-4 p-6 outline-2 midnight:outline-surface-base sketch:outline-content-primary', HANG[side], fill, words)}
          >
            <a href={`#${id}`} className="font-display text-[52px] leading-none font-bold tracking-[-0.02em] text-inherit no-underline [--ds-focus-width:0px] after:absolute after:inset-0 after:z-10 focus-visible:after:outline-4 focus-visible:after:-outline-offset-8 focus-visible:after:outline-current">
              {title}
            </a>
            {/* A picture of the component, not one to use: the face is a link. */}
            <div
              inert
              aria-hidden="true"
              className="min-h-0 grow overflow-hidden border-2 border-edge-strong bg-surface-base p-5 text-content-primary shadow-[6px_6px_0_var(--ds-edge-strong)] transition-[translate,box-shadow] duration-200 ease-[steps(2)] group-focus-within/face:-translate-2 group-focus-within/face:shadow-[14px_14px_0_var(--ds-edge-strong)] group-hover/face:-translate-2 group-hover/face:shadow-[14px_14px_0_var(--ds-edge-strong)] motion-reduce:transition-none"
            >
              {panels[side]}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

const FACES = ['50,2 98,27 50,52 2,27', '2,27 50,52 50,102 2,77', '98,27 50,52 50,102 98,77'];

/** The same cube, small, with one face filled in: which side of it this is. */
export function CubeMark({ side, className }: { side: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 104" aria-hidden="true" className={cn('fill-none stroke-content-primary', className)} strokeWidth={2.5} strokeLinejoin="round">
      {FACES.map((points, at) => <polygon key={points} points={points} className={at === side ? SIDES[side]!.ink : undefined} />)}
    </svg>
  );
}
