import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import { Card } from '../../components/Card';

// The frame the three signed-out flows share: one narrow column, a panel, a
// heading and an optional line under the panel. Composed from `Card` and
// layout utilities.

export interface AuthFrameProps {
  /** The page's `h1`. */
  title: string;
  /** One sentence under the heading: what this screen is for. */
  lede?: ReactNode;
  /** The panel's contents: the summary, the form, a confirmation. */
  children: ReactNode;
  /** A line under the panel — the way to the neighbouring flow. */
  footer?: ReactNode;
}

/**
 * The signed-out page frame. The heading takes a ref and `tabIndex={-1}` so a
 * multi-step flow can move focus to it when the step changes — the new
 * heading is then the first thing read, rather than the reader being left on
 * a button that no longer exists.
 */
export const AuthFrame = forwardRef<HTMLHeadingElement, AuthFrameProps>(function AuthFrame(
  { title, lede, children, footer },
  ref,
) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <Card variant="panel" weight="quiet" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1
            ref={ref}
            tabIndex={-1}
            className="m-0 type-heading-3 text-content-primary"
          >
            {title}
          </h1>
          {lede && <p className="font-sans text-sm text-content-secondary">{lede}</p>}
        </div>
        {children}
      </Card>
      {footer && <p className="font-mono text-sm text-content-secondary">{footer}</p>}
    </div>
  );
});

/**
 * A ref for the heading of a screen that replaces a form: focus goes there
 * rather than being dropped with the button that held it. React calls it when
 * the screen is drawn, so nothing has to watch for the change.
 */
export const focusHeading = (heading: HTMLHeadingElement | null) => heading?.focus();

/** A pause standing in for the network, so the pending state is visible. */
export function respondAfter<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/** The format check every flow here shares. Not a policy: a typo catcher. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
