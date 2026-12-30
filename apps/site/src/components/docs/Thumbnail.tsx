import data from '@/generated/drawings.json';
import type { Drawing, Mark } from '../../../../../packages/design-system/src/lib/preview';

/** The kinds of mark in a drawing, in the order they are painted. */
const MARKS = data.marks as readonly Mark[];
const DRAWINGS = data.drawings as Readonly<Record<string, Drawing | undefined>>;

/** How each kind of mark is painted: in the system's own roles, so a drawing follows the theme. */
const PAINT: Record<Mark, string> = {
  fill: 'fill-edge-default stroke-none',
  tint: 'fill-edge-default stroke-none opacity-40',
  dashed: 'fill-none stroke-edge-default [stroke-width:1.5] [stroke-dasharray:3_3]',
  frame: 'fill-none stroke-edge-default [stroke-width:1.5]',
  box: 'fill-surface-raised stroke-edge-strong [stroke-width:1.5]',
  shade: 'fill-edge-default stroke-none opacity-25',
  inkFill: 'fill-content-primary stroke-none',
  line: 'fill-none stroke-edge-default [stroke-width:1.5]',
  text: 'fill-none stroke-edge-default [stroke-width:3]',
  name: 'fill-none stroke-content-primary [stroke-width:4]',
  title: 'fill-none stroke-content-primary [stroke-width:7]',
  icon: 'fill-none stroke-content-primary [stroke-width:2]',
  accent: 'fill-none stroke-accent-primary [stroke-width:2.5]',
  accentFill: 'fill-accent-primary stroke-none',
  secondary: 'fill-none stroke-accent-secondary [stroke-width:2.5]',
  secondaryFill: 'fill-accent-secondary stroke-none',
  success: 'fill-none stroke-intent-success [stroke-width:2.5]',
  successFill: 'fill-intent-success stroke-none',
  warning: 'fill-none stroke-intent-warning [stroke-width:2.5]',
  warningFill: 'fill-intent-warning stroke-none',
  danger: 'fill-none stroke-intent-danger [stroke-width:2.5]',
  dangerFill: 'fill-intent-danger stroke-none',
  onFill: 'fill-none stroke-surface-raised [stroke-width:3]',
};

/**
 * The small drawing of a component, from its preview file in the package.
 *
 * It is a drawing and not a render: at this size a real component is unreadable, and what tells two
 * apart is their shape.
 */
export function Thumbnail({ name, className = '' }: { name: string; className?: string }) {
  const drawing = DRAWINGS[name];
  if (!drawing) return null;
  return (
    <svg viewBox="0 0 104 78" width={104} height={78} aria-hidden="true" className={`bg-surface-base ${className}`}>
      {MARKS.map((mark) => (drawing[mark] ? <path key={mark} d={drawing[mark]} className={PAINT[mark]} /> : null))}
    </svg>
  );
}
