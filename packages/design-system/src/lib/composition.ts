/**
 * The composition layer's shared vocabulary (ADR 0012): a container owns the
 * control step, the gap and the alignment of what it holds, and the components
 * inside stay context-free.
 *
 * Server-safe on purpose — no hooks, no context, nothing but class strings and
 * one attribute — so `Inline`, `Stack` and `Toolbar` render in a server
 * component and add nothing to a page's client graph.
 */

import { CONTROL_SIZE_ATTRIBUTE } from '../theme/media';
import type { ControlSize } from '../theme/media';

/**
 * The space between a container's items: the gap of a control step, so a row
 * is spaced for the controls in it. Unset, the container's own step's gap
 * (`gap-control`), which is its inherited step's when it declares none.
 * `none` for items that touch, such as a segmented strip.
 */
export type CompositionGap = ControlSize | 'none';

/** Spelled out for Tailwind, which reads the source rather than a template. */
export const GAP_CLASS: Record<CompositionGap | 'inherit', string> = {
  inherit: 'gap-control',
  none: 'gap-0',
  xs: 'gap-control-xs',
  sm: 'gap-control-sm',
  md: 'gap-control-md',
  lg: 'gap-control-lg',
};

/**
 * The label line a stacked field draws above its control: `fieldFrame`'s label
 * is a `type-label` (one line of that role) and its root's gap is `gap-1.5`
 * (0.375rem), so the control's top sits the two together below the field's. `composition.test.tsx` holds
 * the two in step.
 */
export const FIELD_LABEL_OFFSET = 'calc(var(--ds-role-label-size,0.8125rem)*var(--ds-role-label-leading,1.4)+0.375rem)';

/**
 * The attribute that sets the control step for a subtree, or nothing when no
 * step is given — so an undeclared container inherits its parent's.
 */
export function controlSizeAttribute(size: ControlSize | undefined): Record<string, string> {
  return size ? { [CONTROL_SIZE_ATTRIBUTE]: size } : {};
}
