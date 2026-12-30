import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/recipe';
import { frame } from './fieldFrame';

export interface FieldActionProps extends HTMLAttributes<HTMLDivElement> {
  /** The one thing to line up with the controls, usually a `Button`. Put several in an `Inline`. */
  children?: ReactNode;
}

/**
 * Something with no label of its own, level with the controls in a row of
 * labelled fields: the button that submits them.
 *
 * ```tsx
 * <Inline align="field">
 *   <div className="min-w-0 flex-1"><Input label="Title" /></div>
 *   <FieldAction>
 *     <Button variant="primary">Add</Button>
 *   </FieldAction>
 * </Inline>
 * ```
 *
 * It is a field with an empty label: the frame, the label line and the gap are
 * the ones every field draws, so whatever a label's type becomes, the two stay
 * level and nothing has to know how tall a label is (ADR 0012). The empty line
 * is hidden from assistive technology. Labels in the row must stay on one line.
 */
export const FieldAction = forwardRef<HTMLDivElement, FieldActionProps>(function FieldAction(
  { className, children, ...props },
  ref,
) {
  const styles = frame();
  return (
    <div ref={ref} data-slot="field-action" {...props} className={cn(styles.root(), 'w-auto', className)}>
      <span aria-hidden="true" className={styles.label()}>
        {'\u00a0'}
      </span>
      {children}
    </div>
  );
});
