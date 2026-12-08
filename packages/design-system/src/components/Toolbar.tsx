import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { recipe } from '../lib/recipe';
import { controlSizeAttribute, GAP_CLASS } from '../lib/composition';
import type { CompositionProps } from './Inline';

export interface ToolbarProps extends Omit<HTMLAttributes<HTMLElement>, 'title'>, CompositionProps {
  /** The leading cluster: a title, a search field, the filters. */
  children?: ReactNode;
  /**
   * The trailing cluster: the actions. Pushed to the end of the line; on a
   * narrow screen it wraps under the leading cluster and stays at the end.
   */
  actions?: ReactNode;
  /**
   * The name of the group, for a screen reader. Given, the toolbar is a
   * labelled `group`; omitted, it is a plain layout. Never `role="toolbar"`,
   * which promises arrow-key focus this layout does not manage (ADR 0012).
   */
  label?: string;
}

const toolbar = recipe({
  slots: {
    root: 'flex min-w-0 flex-wrap items-center justify-between',
    start: 'flex min-w-0 flex-wrap items-center',
    end: 'ms-auto flex flex-wrap items-center justify-end',
  },
});

/**
 * A row of two clusters, leading and trailing — a panel header, a page's
 * actions, a filter row with its buttons. The container owns the step, the gap
 * and the centre line (ADR 0012); the controls in it are told nothing.
 *
 * ```tsx
 * <Toolbar controlSize="sm" label="Board" actions={<Button variant="primary">NEW CARD</Button>}>
 *   <Input aria-label="Filter" type="search" placeholder="id or title" />
 *   <Select aria-label="Assignee" options={people} />
 * </Toolbar>
 * ```
 *
 * When the line runs out the trailing cluster wraps under the leading one and
 * each line keeps one centre line. Layout only: no frame, ground or weight, and
 * a server component.
 */
export const Toolbar = forwardRef<HTMLElement, ToolbarProps>(function Toolbar(
  { as: Element = 'div', controlSize, gap, label, actions, className, children, ...props },
  ref,
) {
  const styles = toolbar();
  const spacing = GAP_CLASS[gap ?? 'inherit'];
  return (
    <Element
      ref={ref as never}
      data-slot="toolbar"
      role={label ? 'group' : undefined}
      aria-label={label}
      {...controlSizeAttribute(controlSize)}
      {...props}
      className={styles.root({ class: `${spacing} ${className ?? ''}` })}
    >
      {children !== undefined && children !== null && (
        <div data-slot="toolbar-start" className={styles.start({ class: spacing })}>
          {children}
        </div>
      )}
      {actions !== undefined && actions !== null && (
        <div data-slot="toolbar-end" className={styles.end({ class: spacing })}>
          {actions}
        </div>
      )}
    </Element>
  );
});
