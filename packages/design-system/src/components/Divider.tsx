import type React from 'react';
import { cn } from '../lib/recipe';

export interface DividerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Additional classes, e.g. `my-3` for a tighter gap. */
  className?: string;
}

/**
 * A rule between two parts of a page: a hairline, solid on `midnight` and a pencil dash on
 * `sketch`. It is decoration: it says nothing to a screen reader, and the headings either side
 * carry the structure.
 */
export const Divider: React.FC<DividerProps> = ({ className, ...props }) => (
  <div
    data-slot="divider"
    className={cn('my-6 border-t border-edge-subtle sketch:border-dashed', className)}
    aria-hidden="true"
    {...props}
  />
);
