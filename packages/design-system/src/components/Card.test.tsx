import { createRef, type ReactElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import { Card } from './Card';

/**
 * `Card` renders two structurally different things, and `variant` alone picks.
 *
 * The filename bar is the cheapest thing to key the assertions on: it exists in
 * the card form and nowhere else, so its presence identifies the form without
 * asserting on styling, which would be a worse version of a screenshot.
 */
function hasFilenameBar(container: HTMLElement) {
  return container.textContent?.includes('.md') ?? false;
}

const root = (container: HTMLElement) => container.querySelector('[data-slot="card"]') as HTMLElement;

describe('Card form selection', () => {
  it('renders the panel when variant says so, even with a title', () => {
    const { container } = render(<Card variant="panel" title="Scoped themes" />);
    expect(hasFilenameBar(container)).toBe(false);
  });

  it('renders the card when variant says so, even with no title', () => {
    const { container } = render(
      <Card variant="card">
        <p>Body</p>
      </Card>,
    );
    expect(hasFilenameBar(container)).toBe(true);
  });

  it('is a panel unless it says otherwise, whatever it holds', () => {
    const { container, rerender } = render(<Card><p>Body</p></Card>);
    expect(hasFilenameBar(container)).toBe(false);
    rerender(<Card title="Scoped themes"><p>Body</p></Card>);
    expect(hasFilenameBar(container)).toBe(false);
  });
});

describe('Card ref', () => {
  it('forwards its ref to the root of either form', () => {
    const panel = createRef<HTMLDivElement>();
    const card = createRef<HTMLDivElement>();
    render(
      <>
        <Card ref={panel} variant="panel" data-testid="panel" />
        <Card ref={card} variant="card" title="A post" data-testid="card" />
      </>,
    );
    expect(panel.current?.dataset.testid).toBe('panel');
    expect(card.current?.dataset.testid).toBe('card');
  });
});

describe('Card weight', () => {
  it('is quiet by default (DESIGN.md §6): a 1px default edge and no shadow', () => {
    const { container } = render(<Card variant="panel">x</Card>);
    expect(root(container).classList).toContain('border');
    expect(root(container).classList).toContain('border-edge-default');
    expect(root(container).className).not.toContain('shadow-hard');
  });

  it('draws the attention card strong: a 2px strong edge and the hard offset shadow', () => {
    const { container, rerender } = render(<Card variant="panel" weight="strong">x</Card>);
    const strong = ['border-2', 'border-edge-strong', 'shadow-hard-md'];
    expect([...root(container).classList]).toEqual(expect.arrayContaining(strong));
    rerender(<Card variant="card" title="t" weight="strong" />);
    expect([...root(container).firstElementChild!.classList]).toEqual(expect.arrayContaining(strong));
  });

  it('declares its weight on the root so the atoms inside follow it', () => {
    const { container, rerender } = render(<Card variant="panel">x</Card>);
    expect(root(container).getAttribute('data-weight')).toBe('quiet');
    rerender(<Card variant="panel" weight="strong">x</Card>);
    expect(root(container).getAttribute('data-weight')).toBe('strong');
    rerender(<Card variant="card" title="t" />);
    expect(root(container).getAttribute('data-weight')).toBe('quiet');
  });

  it('keeps the accent stripe at either weight', () => {
    const { container, rerender } = render(<Card variant="panel" accent="danger">x</Card>);
    expect([...root(container).classList]).toEqual(expect.arrayContaining(['border-s-4', 'border-s-intent-danger']));
    rerender(<Card variant="panel" weight="strong" accent="danger">x</Card>);
    expect([...root(container).classList]).toEqual(expect.arrayContaining(['border-s-4', 'border-s-intent-danger']));
  });
});

describe('Card root', () => {
  it.each(['panel', 'card'] as const)('draws the %s form with no inline style but the caller\'s, which lands on the root', (variant) => {
    const { container, rerender } = render(variant === 'card'
      ? <Card variant="card" title="t" accent="danger" weight="strong" imgSrc="x.png" href="/x" art="[]" />
      : <Card title="t" accent="danger" weight="strong" badge="b" />);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
    rerender(<Card variant={variant} title="t" style={{ opacity: 0.5 }} />);
    expect(root(container).style.opacity).toBe('0.5');
  });

  it('gives way to the caller\'s padding and width', () => {
    const { container } = render(<Card variant="card" title="t" className="max-w-none p-0" />);
    expect(root(container).classList).toContain('max-w-none');
    expect(root(container).className).not.toContain('544px');
  });
});

describe('Card link', () => {
  it('says what more there is to learn, after the words it shows', () => {
    const { getByRole, rerender } = render(<Card variant="card" title="Latency" href="/latency" />);
    expect(getByRole('link', { name: 'Learn more about Latency' }).textContent).toBe('Learn more →');
    rerender(<Card variant="card" href="/latency" />);
    expect(getByRole('link', { name: 'Learn more' })).toBeTruthy();
  });
});

describe('Card badge', () => {
  const badge = (node: ReactElement) => render(node).getByText('Draft').classList.contains('uppercase');

  it('draws a state in capitals', () => {
    expect(badge(<Card variant="panel" accent="info" badge="Draft" />)).toBe(true);
  });

  it('leaves a label that is not a state as typed', () => {
    expect(badge(<Card variant="panel" accent="tertiary" badge="Draft" />)).toBe(false);
  });

  it('draws a badge it is given as it is', () => {
    expect(badge(<Card variant="panel" accent="info" badge={<Badge accent="info" status={false}>Draft</Badge>} />)).toBe(false);
  });

  it('is the same mark as a Badge in that accent', () => {
    const card = render(<Card variant="panel" accent="warning" badge="Draft" />).container.querySelector('[data-slot="badge"]')!;
    expect(card.outerHTML).toBe(render(<Badge accent="warning">Draft</Badge>).container.innerHTML);
  });
});
