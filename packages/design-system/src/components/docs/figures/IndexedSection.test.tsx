import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IndexedSection } from './IndexedSection';

describe('IndexedSection', () => {
  it('is a region named by its heading, at the requested level', () => {
    render(
      <IndexedSection index="A" title="What changed" headingLevel={2} actions={<button type="button">Comment</button>}>
        content
      </IndexedSection>,
    );
    expect(screen.getByRole('region', { name: 'What changed' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'What changed' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Comment' })).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('renders title with data-slot', () => {
    const { container } = render(<IndexedSection index="01" title="Summary">body</IndexedSection>);
    const title = container.querySelector('[data-slot="indexed-section-title"]');
    expect(title).toBeTruthy();
    expect(title?.textContent).toBe('Summary');
  });

  it('has a box of its own, which only a quiet section gives up inside another frame', () => {
    const { container } = render(<IndexedSection index="1" title="Standalone" />);
    const classes = [...container.firstElementChild!.classList];
    expect(classes).toContain('bg-surface-base');
    expect(classes).toContain('quiet:in-data-framed:border-0');
    expect(classes).toContain('strong:in-data-framed:bg-surface-raised');
  });

  it('has the title inside the box when quiet, and in a bar when strong', () => {
    const { container } = render(<IndexedSection index="1" title="Standalone" />);
    const header = [...container.querySelector('[data-slot="indexed-section-header"]')!.classList];
    expect(header).toContain('quiet:pt-5');
    expect(header).toContain('strong:border-b-2');
    expect(header.filter((name) => /^border-[bt]/.test(name))).toEqual([]);
  });

  it('declares its weight for what is inside it', () => {
    const { container } = render(<IndexedSection index="1" title="Standalone" weight="strong" />);
    expect(container.firstElementChild!.getAttribute('data-weight')).toBe('strong');
  });
});
