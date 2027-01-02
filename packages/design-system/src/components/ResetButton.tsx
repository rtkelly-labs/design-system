import { Button } from './Button';
import type { ButtonElementProps } from './Button';
import { cn } from '../lib/recipe';

/** `Button`'s own disabled treatment, for one that only says it is and so keeps the focus it has. */
export const OFF =
  'aria-disabled:cursor-not-allowed aria-disabled:border-edge-subtle aria-disabled:bg-surface-sunken '
  + 'aria-disabled:text-content-muted aria-disabled:shadow-none';

/**
 * Puts settings back. Pressing it leaves nothing to put back, and `disabled` would then drop the focus it
 * has, so it says so with `aria-disabled` and keeps its place, as the ends of `Pagination` do.
 */
export function ResetButton({ unchanged, onClick, className, ref, ...props }: ButtonElementProps & { unchanged: boolean }) {
  return <Button ref={ref} type="button" {...props} aria-disabled={unchanged || undefined} onClick={unchanged ? undefined : onClick} className={cn(OFF, className)} />;
}
