import { createRef, forwardRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { LinkProvider, type LinkComponentProps } from './LinkProvider';

/**
 * The element, not the styling, is what this component decides.
 *
 * Its own documentation makes the case: "a control that *navigates* must be an
 * `<a>`, or it loses middle-click, open-in-new-tab, the status-bar URL preview,
 * and its announcement as a link to a screen reader". `href` is what selects
 * that, and nothing asserted it.
 */
describe('Button', () => {
  it('renders a button by default', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
  });

  it('renders an anchor when given an href, because navigation is a link', () => {
    render(<Button href="/pricing">See pricing</Button>);
    const link = screen.getByRole('link', { name: 'See pricing' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/pricing');
  });

  it("goes through the site's router inside the site, and past it outside", () => {
    const ref = createRef<HTMLButtonElement | HTMLAnchorElement>();
    const Router = forwardRef<HTMLAnchorElement, LinkComponentProps>(function Router({ href, ...props }, to) {
      return <a ref={to} {...props} href={`/site${href}`}>{props.children}</a>;
    });
    render(<LinkProvider component={Router}><Button ref={ref} href="/pricing" variant="primary">In</Button><Button href="https://example.com">Out</Button></LinkProvider>);
    const link = screen.getByRole('link', { name: 'In' });
    expect(link.getAttribute('href')).toBe('/site/pricing');
    expect(link.getAttribute('data-slot')).toBe('button');
    expect(ref.current).toBe(link);
    expect(screen.getByRole('link', { name: 'Out' }).outerHTML).toMatch(/href="https:\/\/example.com"/);
    expect(screen.getByRole('link', { name: 'Out' }).getAttribute('target')).toBeNull();
  });

  /**
   * A `target="_blank"` document can reach back through `window.opener`. Modern
   * browsers imply `noopener`, but not every renderer this package ships into is
   * a modern browser — the component says so, and this holds it to it.
   */
  it('adds rel=noopener noreferrer to a new-tab link', () => {
    render(
      <Button href="https://example.com" target="_blank">
        EXTERNAL
      </Button>,
    );
    expect(screen.getByRole('link').getAttribute('rel')).toBe('noopener noreferrer');
  });

  it("lets a caller's explicit rel win", () => {
    render(
      <Button href="https://example.com" target="_blank" rel="me">
        MINE
      </Button>,
    );
    expect(screen.getByRole('link').getAttribute('rel')).toBe('me');
  });

  it('does not add a rel to a same-tab link', () => {
    render(<Button href="/docs">Docs</Button>);
    expect(screen.getByRole('link').getAttribute('rel')).toBeNull();
  });

  it('forwards its ref to the anchor when it renders one', () => {
    const ref = createRef<HTMLButtonElement | HTMLAnchorElement>();
    render(
      <Button ref={ref} href="/x">
        GO
      </Button>,
    );
    expect(ref.current?.tagName).toBe('A');
  });

  it('forwards arbitrary button attributes', () => {
    render(
      <Button type="submit" disabled>
        Save
      </Button>,
    );
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.type).toBe('submit');
    expect(button.disabled).toBe(true);
  });

  // #252: a pending submit rendered exactly like a pressable one.
  it('carries a disabled treatment, and gates the press affordance on being enabled', () => {
    render(
      <Button disabled variant="secondary">
        Save
      </Button>,
    );
    const cls = screen.getByRole('button').className;
    expect(cls).toContain('disabled:bg-surface-sunken');
    expect(cls).toContain('disabled:text-content-muted');
    expect(cls).toContain('disabled:shadow-none');
    expect(cls).toContain('not-disabled:not-aria-disabled:hover:shadow-hard-lg');
    expect(cls).not.toMatch(/(^|\s)hover:shadow-hard-lg/);
  });
});

/**
 * #303 disabled its submits while a request was in flight, and `disabled` on a
 * focused button drops focus to `<body>`. `pending` is the replacement: still
 * focusable, `aria-disabled`, and deaf to activation. The keyboard half — Enter
 * and Space on the button, Enter in a field — is a real browser's to prove,
 * because jsdom does not turn a keypress into a click; `tests/a11y.spec.ts`
 * drives it through the account flows. What jsdom can prove is that the click
 * every one of those becomes is cancelled.
 */
describe('Button — pending', () => {
  it('reports aria-disabled rather than the disabled attribute, and keeps its tab stop', () => {
    render(<Button pending>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.tabIndex).toBe(0);
    expect(button.hasAttribute('data-pending')).toBe(true);
  });

  it('keeps focus when it turns pending', () => {
    const { rerender } = render(<Button pending={false}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();
    rerender(<Button pending>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('does not run onClick while pending, and does again once it is not', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button pending onClick={onClick}>
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();

    rerender(
      <Button pending={false} onClick={onClick}>
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not submit its form while pending', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const { rerender } = render(
      <form onSubmit={onSubmit}>
        <Button type="submit" pending={false}>
          Save
        </Button>
      </form>,
    );
    screen.getByRole('button').click();
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(
      <form onSubmit={onSubmit}>
        <Button type="submit" pending>
          Save
        </Button>
      </form>,
    );
    screen.getByRole('button').click();
    screen.getByRole('button').click();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('keeps its accessible name, with the spinner hidden from assistive technology', () => {
    render(
      <Button pending>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    const spinner = button.querySelector('[data-slot="spinner"]');
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');
    expect(spinner?.hasAttribute('role')).toBe(false);
  });

  it('announces pendingLabel through a status region that exists before it is filled', () => {
    const { rerender } = render(
      <Button pending={false} pendingLabel="Saving your changes">
        Save
      </Button>,
    );
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    expect(status.className).toContain('sr-only');

    rerender(
      <Button pending pendingLabel="Saving your changes">
        Save
      </Button>,
    );
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Saving your changes');
  });

  it('adds no status region to a button that never passes pending', () => {
    render(<Button>Save</Button>);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('lets disabled win when both are set', () => {
    render(
      <Button disabled pending>
        Save
      </Button>,
    );
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    expect(button.hasAttribute('data-pending')).toBe(false);
  });

  it('is not offered on the anchor form', () => {
    // @ts-expect-error `pending` is `never` when `href` is given.
    render(<Button href="/x" pending>GO</Button>);
    const link = screen.getByRole('link');
    expect(link.hasAttribute('pending')).toBe(false);
    expect(link.hasAttribute('aria-disabled')).toBe(false);
  });
});

/**
 * The classes are the contract here: the looks were
 * chosen on a board as exact utility sets, and jsdom cannot measure pixels.
 */
describe('Button variants and sizes', () => {
  const classesOf = () => screen.getByRole('button').className;

  it('defaults to quiet: neutral outline, transparent fill, no shadow at rest', () => {
    render(<Button>Cancel</Button>);
    const cls = classesOf();
    expect(cls).toContain('border-edge-default');
    expect(cls).toContain('bg-transparent');
    expect(cls).toContain('text-content-primary');
    expect(cls).toContain('hover:border-accent-primary');
    expect(cls).toContain('hover:shadow-hard-md');
    // The hover shadow is gated; the only shadow at rest would be an ungated one.
    expect(cls.split(/\s+/)).not.toContain('shadow-hard-md');
  });

  it('draws secondary as an edge-strong outline, with a hard shadow only when strong', () => {
    render(<Button variant="secondary">Save draft</Button>);
    const tokens = classesOf().split(/\s+/);
    expect(tokens).toContain('border-edge-strong');
    expect(tokens).toContain('bg-transparent');
    expect(tokens).toContain('strong:shadow-hard-md');
    expect(tokens).not.toContain('shadow-hard-md');
    expect(tokens).not.toContain('bg-accent-secondary');
  });

  it('draws danger as an outline that fills on hover and focus', () => {
    render(<Button variant="danger">Delete</Button>);
    const cls = classesOf();
    expect(cls).toContain('border-intent-danger');
    expect(cls).toContain('text-intent-danger');
    expect(cls).toContain('hover:bg-intent-danger');
    expect(cls).toContain('hover:text-content-inverse');
    expect(cls).toContain('focus-visible:bg-intent-danger');
    expect(cls).toContain('focus-visible:text-content-inverse');
  });

  it('sizes on the control scale: xs 28px, icon 32px, icon-touch 40px (ADR 0011)', () => {
    // The pixel values live in `media.ts`; the class names are the contract.
    const { rerender } = render(<Button size="xs">GO</Button>);
    expect(classesOf()).toContain('h-control-xs');
    rerender(
      <Button size="icon" aria-label="Close">
        x
      </Button>,
    );
    expect(classesOf()).toContain('h-control-sm');
    expect(classesOf()).toContain('w-control-sm');
    rerender(
      <Button size="icon-touch" aria-label="Close">
        x
      </Button>,
    );
    expect(classesOf()).toContain('h-control-md');
    expect(classesOf()).toContain('w-control-md');
  });

  it('requires an aria-label on the icon-only sizes, in the types', () => {
    // @ts-expect-error an icon-only button has no text, so it needs a name.
    render(<Button size="icon">x</Button>);
    // @ts-expect-error likewise for the touch size.
    render(<Button size="icon-touch">x</Button>);
    // @ts-expect-error and for a square of the container's step (ADR 0012).
    render(<Button square>x</Button>);
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('gives an icon-only button its accessible name', () => {
    render(
      <Button size="icon" aria-label="Previous week">
        &lt;
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDefined();
  });
});

/**
 * DESIGN.md §6: quiet is the default everywhere, the primary action included. The
 * page's one primary action opts in with `weight="strong"`, which is written as
 * `data-weight` so the `strong:` shadow applies to the button itself.
 */
describe('Button weight', () => {
  it('draws even the primary variant quiet by default: no weight, no shadow at rest', () => {
    render(<Button variant="primary">PUBLISH</Button>);
    const button = screen.getByRole('button');
    expect(button.hasAttribute('data-weight')).toBe(false);
    const tokens = button.className.split(/\s+/);
    expect(tokens.filter((t) => /^shadow-hard/.test(t))).toEqual([]);
    expect(tokens).toContain('strong:shadow-hard-md');
  });

  it('declares weight="strong" on the element, button and anchor forms alike', () => {
    const { rerender } = render(<Button variant="primary" weight="strong">PUBLISH</Button>);
    expect(screen.getByRole('button').getAttribute('data-weight')).toBe('strong');
    rerender(<Button href="/go" variant="primary" weight="strong">GO</Button>);
    expect(screen.getByRole('link').getAttribute('data-weight')).toBe('strong');
  });

  it('leaves a caller-written data-weight alone when no weight prop is given', () => {
    render(<Button data-weight="strong">PUBLISH</Button>);
    expect(screen.getByRole('button').getAttribute('data-weight')).toBe('strong');
  });
});

describe('Button bare', () => {
  it('has no edge, fill or shadow at rest, at any weight', () => {
    render(<Button variant="bare" square aria-label="Close panel">x</Button>);
    const tokens = screen.getByRole('button', { name: 'Close panel' }).className.split(/\s+/);
    expect(tokens).toContain('border-transparent');
    expect(tokens).toContain('bg-transparent');
    expect(tokens.some((t) => /^strong:shadow|^shadow-hard/.test(t))).toBe(false);
  });
});
