'use client';

import { createContext, forwardRef, useCallback, useMemo, useRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { recipe } from '../lib/recipe';
import { controlSizeAttribute } from '../lib/composition';
import type { ControlSize } from '../theme/media';
import { findHueCollisions } from './buttonHues';
import type { ButtonColourRole } from './buttonHues';

/**
 * What a Button in a group tells it. `register` returns the way back out.
 * `null` outside a group, which is the normal case and costs nothing.
 */
export interface ButtonGroupContextValue {
  register: (id: string, role: ButtonColourRole) => () => void;
}

/** Read by `Button`. Not part of the public vocabulary: a caller wraps, never reads. */
export const buttonGroupContext = createContext<ButtonGroupContextValue | null>(null);

/**
 * The one use of `process.env.NODE_ENV` in the package, written as the bare
 * expression so a consumer's bundler replaces it and strips the check from a
 * production build. Declared here, module-scoped, because the declaration build
 * reads no `@types/node`.
 */
declare const process: { env: { NODE_ENV?: string } };

// A row of the composition layer (ADR 0012): spaced by its step's gap (`md`'s
// 12px is the `gap-3` it always had) and centred on the control line.
const group = recipe({
  base: 'flex flex-wrap items-center gap-control',
});

export interface ButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** The Buttons. Anything else is laid out beside them and ignored by the rule. */
  children: ReactNode;
  /**
   * The control step of the Buttons in the group, declared once on the group
   * rather than on each (ADR 0012). A Button's own `size` still overrides it.
   * Unset, the group takes its container's step.
   */
  controlSize?: ControlSize;
}

/**
 * A row of Buttons that answer to each other: a dialog's footer, a form's
 * action bar, a danger zone.
 *
 * It renders `role="group"` and is where D3's rule lives: **a danger Button
 * never sits beside a Button of the same hue.** Colour alone must not tell a
 * destructive action from its neighbour (WCAG 1.4.1). No accent shares a hue
 * with `intent.danger` on either Level today, so the rule is a guard against a
 * Level that reintroduces one. Each Button
 * inside registers the Role it paints with; in development the group compares
 * their hues on every Level through the declared `accentHue` / `intentHue`
 * maps and `console.warn`s once per distinct collision. Production builds do no
 * work at all.
 *
 * It also warns when a group holds more than one `primary` Button: a group
 * has one main action, and the rest step down the ladder.
 *
 * `Modal` and `AlertDialog` render their footers as a ButtonGroup, so the rule
 * applies there without the caller opting in. `findHueCollisions` is the same
 * check as a pure function, for a test.
 *
 * What it cannot see: a colour set through `className`, a Button nested inside
 * another component's own wrapper, and Buttons in two separate groups.
 *
 * ```tsx
 * <ButtonGroup aria-label="Danger zone">
 *   <Button variant="quiet">CANCEL</Button>
 *   <Button variant="danger" bracketed>DELETE ACCOUNT</Button>
 * </ButtonGroup>
 * ```
 */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup(
  { children, className, controlSize, ...rest },
  ref,
) {
  const roles = useRef(new Map<string, ButtonColourRole>());
  const warned = useRef(new Set<string>());

  const register = useCallback((id: string, role: ButtonColourRole) => {
    roles.current.set(id, role);
    if (process.env.NODE_ENV !== 'production') {
      const list = [...roles.current.values()];
      const hits = findHueCollisions(list);
      const key = hits.map((hit) => `${hit.level}:${hit.hue}`).join('|');
      if (key && !warned.current.has(key)) {
        warned.current.add(key);
        console.warn(
          '[design-system] ButtonGroup: a danger Button sits beside a Button of the same hue (' +
            hits.map((hit) => `${hit.hue} on ${hit.level}`).join(', ') +
            '). Colour alone must not tell a destructive action from its neighbour — ' +
            'make the neighbour variant="quiet" or "secondary".',
        );
      }
      // One main action per group: two filled primaries leave the reader to pick.
      const primaries = list.filter((r) => r.kind === 'accent' && r.role === 'primary').length;
      if (primaries > 1 && !warned.current.has('primary')) {
        warned.current.add('primary');
        console.warn(
          `[design-system] ButtonGroup: ${primaries} primary Buttons in one group. A group has one main ` +
            'action; make the others variant="quiet" or "secondary".',
        );
      }
    }
    return () => {
      roles.current.delete(id);
    };
  }, []);

  const value = useMemo(() => ({ register }), [register]);

  return (
    <buttonGroupContext.Provider value={value}>
      <div
        data-slot="button-group"
        ref={ref}
        role="group"
        {...controlSizeAttribute(controlSize)}
        {...rest}
        className={group({ class: className })}
      >
        {children}
      </div>
    </buttonGroupContext.Provider>
  );
});
