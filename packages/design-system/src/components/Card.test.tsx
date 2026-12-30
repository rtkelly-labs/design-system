import { createRef, type ReactElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import { Card } from './Card';

/**
 * `Card` renders two structurally different things, and which one it picks was
 * historically inferred from whether a `title` happened to be set. #92 added an
 * explicit `variant`.
 *
 * The filename bar is the cheapest thing to key the assertions on: it exists in
 * the card form and nowhere else, so its presence identifies the form without
 * asserting on styling, which would be a worse version of a screenshot.
 */
function hasFilenameBar(container: HTMLElement) {
  return container.textContent?.includes('.md') ?? false;
}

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

  it('lets variant override the deprecated panel prop', () => {
    const { container } = render(<Card panel variant="card" title="Scoped themes" />);
    expect(hasFilenameBar(container)).toBe(true);
  });

  describe('the inference kept for call sites predating variant', () => {
    it('still picks the panel for children with no title', () => {
      const { container } = render(
        <Card>
          <p>Body</p>
        </Card>,
      );
      expect(hasFilenameBar(container)).toBe(false);
    });

    it('still picks the card once a title appears — the surprise variant exists to remove', () => {
      const { container } = render(
        <Card title="Scoped themes">
          <p>Body</p>
        </Card>,
      );
      expect(hasFilenameBar(container)).toBe(true);
    });

    it('still honours the deprecated panel prop', () => {
      const { container } = render(<Card panel title="Scoped themes" />);
      expect(hasFilenameBar(container)).toBe(false);
    });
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
  const root = (container: HTMLElement) => container.querySelector('[data-slot="card"]') as HTMLElement;

  it('is quiet by default (DESIGN.md §6): a 1px default edge and no shadow', () => {
    const { container } = render(<Card variant="panel">x</Card>);
    expect(root(container).style.borderTopWidth).toBe('1px');
    expect(root(container).style.borderColor).toContain('var(--ds-border-default)');
    expect(root(container).style.boxShadow).toBe('');
  });

  it('draws the attention card strong: a 2px strong edge and the hard offset shadow', () => {
    const { container, rerender } = render(<Card variant="panel" weight="strong">x</Card>);
    expect(root(container).style.borderTopWidth).toBe('2px');
    expect(root(container).style.borderColor).toContain('var(--ds-border-strong)');
    expect(root(container).style.boxShadow).toContain('var(--ds-shadow-color)');
    rerender(<Card title="t" weight="strong" />);
    const frame = root(container).firstElementChild as HTMLElement;
    expect(frame.style.boxShadow).toContain('var(--ds-shadow-color)');
  });

  it('declares its weight on the root so the atoms inside follow it', () => {
    const { container, rerender } = render(<Card variant="panel">x</Card>);
    expect(root(container).getAttribute('data-weight')).toBe('quiet');
    rerender(<Card variant="panel" weight="strong">x</Card>);
    expect(root(container).getAttribute('data-weight')).toBe('strong');
    rerender(<Card title="t" />);
    expect(root(container).getAttribute('data-weight')).toBe('quiet');
  });

  it('keeps the accent stripe at either weight', () => {
    const { container, rerender } = render(<Card variant="panel" accent="danger">x</Card>);
    expect(root(container).style.borderLeftWidth).toBe('4px');
    rerender(<Card variant="panel" weight="strong" accent="danger">x</Card>);
    expect(root(container).style.borderLeftWidth).toBe('4px');
  });
});

describe('Card link', () => {
  it('says what more there is to learn, after the words it shows', () => {
    const { getByRole, rerender } = render(<Card title="Latency" href="/latency" />);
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
