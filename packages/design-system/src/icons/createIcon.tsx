import type { FunctionComponent, RefAttributes, SVGProps } from 'react';
import { cn } from '../lib/recipe';

/** 16, 20, 24, 32 and 40px. */
export type IconSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE: Record<IconSize, number> = { sm: 16, md: 20, lg: 24, xl: 32, '2xl': 40 };

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'ref' | 'width' | 'height' | 'strokeWidth'> {
  /** Left out, the icon follows the text it is in: a quarter larger than the letters. */
  size?: IconSize;
  /** What the icon says, where no words beside it do. Left out, the icon is hidden from assistive technology. */
  label?: string;
}

export type Icon = FunctionComponent<IconProps & RefAttributes<SVGSVGElement>>;

/**
 * The icons that point along the line of text: back and forward, previous and next, into and out of.
 * Right to left they point the other way. Inside a chart or code, pinned `dir="ltr"`, they do not.
 */
const MIRRORED = new Set(['ArrowLeft', 'ArrowRight', 'ChevronLeft', 'ChevronRight']);

function build(name: string, d: string, drawn: boolean, lead?: string): Icon {
  const Component: Icon = ({ ref, size, label, className, ...props }) => (
    <svg
      ref={ref}
      data-slot="icon"
      viewBox={drawn ? '0 0 24 24' : '0 -960 960 960'}
      width={size ? SIZE[size] : '1.25em'}
      height={size ? SIZE[size] : '1.25em'}
      fill={drawn ? 'none' : 'currentColor'}
      {...(drawn && { stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'butt', strokeLinejoin: 'miter' })}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('inline-block shrink-0 align-[-0.275em]', MIRRORED.has(name) && 'rtl:-scale-x-100', className)}
      {...props}
    >
      {lead && <path data-part="lead" d={lead} stroke="currentColor" />}
      <path d={d} />
    </svg>
  );
  Component.displayName = `${name}Icon`;
  return Component;
}

/** An icon from Material Symbols: a filled path on its 960 grid. */
export function createIcon(name: string, d: string): Icon {
  return build(name, d, false);
}

/**
 * An icon Material does not have, drawn to match it: the centre lines of 1.5px strokes on a 24px grid.
 *
 * The line, its ends and its colour are given, so all there is to write is the path.
 * `iconProblems(d)` says what in a path does not match. `lead` is a part a caller may colour by
 * itself, through `[data-part=lead]`.
 *
 * @example
 * ```tsx
 * export const PlugIcon = drawIcon('Plug', 'M8 3v6M16 3v6M5 9h14v6H5zM12 15v6');
 * ```
 */
export function drawIcon(name: string, d: string, lead?: string): Icon {
  return build(name, d, true, lead);
}
