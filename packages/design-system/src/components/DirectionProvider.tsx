import type { ReactNode } from 'react';
import { DirectionProvider as BaseDirectionProvider } from '@base-ui/react/direction-provider';

/** The way text runs: left to right, or right to left. */
export type Direction = 'ltr' | 'rtl';

export interface DirectionProviderProps {
  /** The page's direction, the same as the `dir` on its `<html>`. */
  direction: Direction;
  children: ReactNode;
}

/**
 * Tells the menus, sliders, tabs and other widgets inside it which way the
 * page reads, so their arrow keys and their popups follow it.
 *
 * Layout and this package's own keys follow the `dir` attribute by themselves.
 * The widgets cannot read it, so a right-to-left page sets both: `dir="rtl"`
 * on `<html>` and this provider around the app. A left-to-right page needs
 * neither.
 *
 * ```tsx
 * <html dir="rtl">
 *   <body>
 *     <DirectionProvider direction="rtl">{children}</DirectionProvider>
 *   </body>
 * </html>
 * ```
 */
export function DirectionProvider({ direction, children }: DirectionProviderProps) {
  return <BaseDirectionProvider direction={direction}>{children}</BaseDirectionProvider>;
}
