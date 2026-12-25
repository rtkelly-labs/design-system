import type { ReactNode, HTMLAttributes } from 'react';
import type { AccentToken } from '../lib/theme';
import { cn } from '../lib/recipe';
import { accentTextClass } from '../lib/accentClasses';

const NBSP = '\u00a0';

export interface BracketTextProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  /**
   * Semantic emphasis. Roles only — `'white'` was still accepted here after
   * #138 removed the hue vocabulary from the component API, because the union
   * named it explicitly and the class map was typed `Record<string, string>`.
   * An appearance name in a component API is the defect ADR 0001 exists to
   * prevent; omit `accent` for the default ink.
   */
  accent?: AccentToken;
  className?: string;
}

export function BracketText({
  children,
  accent,
  className = '',
  ...props
}: BracketTextProps) {
  // No per-render object: the map lives in `lib/accentClasses`, written once.
  const accentClass = accent ? accentTextClass(accent) : '';

  // A no-break space, not a space, between each bracket and the text: a wrapping title must
  // never strand a `]` alone on the last line, or open a line with `[` and nothing after it.
  // The brackets are in the display face whatever the text is in: its are centred on capitals.
  return (
    <span data-slot="bracket-text" className={cn(accentClass, className)} {...props}>
      <span aria-hidden="true" className="font-display">[</span>
      {NBSP}
      {children}
      {NBSP}
      <span aria-hidden="true" className="font-display">]</span>
    </span>
  );
}
