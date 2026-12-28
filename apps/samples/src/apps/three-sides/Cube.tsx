import { cn } from '@rtkelly-labs/design-system';

/** The three places, in the order their faces are drawn. On paper the inks are stepped, full on top. */
export const SIDES = [
  { id: 'docs', title: 'Docs', lede: 'Install it and read', fill: 'bg-accent-primary', ink: 'fill-accent-primary', words: 'text-content-inverse', rule: 'border-accent-primary' },
  { id: 'parts', title: 'Parts', lede: 'Each with its props', fill: 'bg-accent-secondary sketch:bg-accent-secondary/55', ink: 'fill-accent-secondary sketch:fill-accent-secondary/55', words: 'midnight:text-content-inverse sketch:text-content-primary', rule: 'border-accent-secondary' },
  { id: 'pages', title: 'Pages', lede: 'Whole ones to copy', fill: 'bg-accent-tertiary sketch:bg-accent-tertiary/25', ink: 'fill-accent-tertiary sketch:fill-accent-tertiary/25', words: 'midnight:text-content-inverse sketch:text-content-primary', rule: 'border-accent-tertiary' },
] as const;

/**
 * Where each face hangs, how it is sheared to lie on the cube, and which way it comes off.
 * 0.866 is half a cube's width when every edge is drawn the same length.
 */
const HANG = [
  'top-[calc(var(--edge)*0.5)] left-0 [transform:translate(var(--out-x,0px),var(--out-y,0px))_matrix(0.866,-0.5,0.866,0.5,0,0)] hover:[--out-y:-2rem] focus-visible:[--out-y:-2rem]',
  'top-[calc(var(--edge)*0.5)] left-0 [transform:translate(var(--out-x,0px),var(--out-y,0px))_matrix(0.866,0.5,0,1,0,0)] hover:[--out-x:-1.75rem] hover:[--out-y:1rem] focus-visible:[--out-x:-1.75rem] focus-visible:[--out-y:1rem]',
  'top-(--edge) left-[calc(var(--edge)*0.866)] [transform:translate(var(--out-x,0px),var(--out-y,0px))_matrix(0.866,-0.5,0,1,0,0)] hover:[--out-x:1.75rem] hover:[--out-y:1rem] focus-visible:[--out-x:1.75rem] focus-visible:[--out-y:1rem]',
];

/** One cube that is the page's index: each face is a link, and comes off when it is pointed at. */
export function Cube({ className }: { className?: string }) {
  return (
    <nav aria-label="Places" className={cn('relative h-[calc(var(--edge)*2)] w-[calc(var(--edge)*1.732)]', className)}>
      {SIDES.map(({ id, title, lede, fill, words }, side) => (
        <a
          key={id}
          href={`#${id}`}
          className={cn(
            'absolute flex size-(--edge) origin-top-left flex-col justify-end p-[calc(var(--edge)*0.08)] no-underline',
            'outline-2 midnight:outline-surface-base sketch:outline-content-primary focus-visible:outline-4 focus-visible:outline-content-primary',
            'transition-transform duration-200 ease-[steps(2)] motion-reduce:transition-none',
            HANG[side],
            fill,
            words,
          )}
        >
          <span className="font-display text-[calc(var(--edge)*0.27)] leading-[1.08] font-bold tracking-[-0.02em]">{title}</span>
          <span className="text-[max(0.8125rem,calc(var(--edge)*0.056))] leading-tight font-semibold">{lede}</span>
        </a>
      ))}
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
