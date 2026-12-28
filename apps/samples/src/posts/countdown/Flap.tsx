import { cn } from '@rtkelly-labs/design-system';

const FACE = "[font-family:'Big_Shoulders_Display'] font-black";
export const NUMBER_HEIGHT = 178;

function Half({ children, side, squash = 1 }: { children: string; side: 'top' | 'bottom'; squash?: number }) {
  return (
    <div
      className={cn('absolute inset-x-0 h-1/2 overflow-hidden bg-surface-raised', side === 'top' ? 'top-0 origin-bottom' : 'bottom-0 origin-top')}
      style={{ transform: squash === 1 ? undefined : `scaleY(${squash})` }}
    >
      <span
        className={cn('absolute left-0 whitespace-pre text-content-primary', FACE, side === 'top' ? 'top-0' : 'bottom-0')}
        style={{ fontSize: 218, lineHeight: `${NUMBER_HEIGHT}px`, height: NUMBER_HEIGHT }}
      >
        {children}
      </span>
    </div>
  );
}

/** A number on a split-flap board. `since` is how many frames ago it changed: the leaf falls in two poses. */
export function Flap({ value, was, since }: { value: string; was: string; since: number }) {
  const folding = since < 2;
  const falling = since >= 2 && since < 4;
  return (
    <div className="relative" style={{ height: NUMBER_HEIGHT }}>
      <Half side="top">{value}</Half>
      <Half side="bottom">{folding || falling ? was : value}</Half>
      {folding ? <Half side="top" squash={0.45}>{was}</Half> : null}
      {falling ? <Half side="bottom" squash={0.55}>{value}</Half> : null}
      <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-surface-base" />
    </div>
  );
}

/** A word that is pushed up into its line from below, in four held poses, and then does not move. */
export function Slam({ children, since }: { children: string; since: number }) {
  const pose = since < 0 ? 100 : [62, 22, -6, 0][Math.min(3, Math.floor(since / 2))]!;
  return (
    <span className="block overflow-hidden pb-1">
      <span className={cn('block leading-[0.86] uppercase', FACE)} style={{ transform: `translateY(${pose}%)` }}>{children}</span>
    </span>
  );
}
