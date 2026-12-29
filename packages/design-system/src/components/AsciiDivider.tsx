import { forwardRef } from 'react';
import { Divider } from './Divider';
import type { DividerProps } from './Divider';

export type AsciiDividerProps = DividerProps;

/**
 * @deprecated Use {@link Divider}, which draws a line. For the character rule this was named
 * after (`//====//`), write `<Divider variant="terminal" />`.
 */
export const AsciiDivider = forwardRef<HTMLDivElement, AsciiDividerProps>(function AsciiDivider(props, ref) {
  return <Divider ref={ref} {...props} />;
});
