import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DrawingSheet } from './DrawingSheet';
import { IndexedSection } from './IndexedSection';

describe('DrawingSheet', () => {
  it('draws numbered columns and lettered rows, hidden from assistive technology', () => {
    const { container } = render(<DrawingSheet columns={3} rows={2}><p>body</p></DrawingSheet>);
    const columns = container.querySelector('[data-slot="drawing-sheet-columns"]');
    const rows = container.querySelector('[data-slot="drawing-sheet-rows"]');
    expect(columns?.textContent).toBe('123');
    expect(rows?.textContent).toBe('AB');
    expect(columns?.getAttribute('aria-hidden')).toBe('true');
    expect(rows?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('drops a ruler set to zero', () => {
    const { container } = render(<DrawingSheet columns={0} rows={0} />);
    expect(container.querySelector('[data-slot="drawing-sheet-columns"]')).toBeNull();
    expect(container.querySelector('[data-slot="drawing-sheet-rows"]')).toBeNull();
  });

  it('skips I and O in row references, and numbers a second pass', () => {
    const { container } = render(<DrawingSheet columns={0} rows={26} />);
    const labels = Array.from(container.querySelectorAll('[data-slot="drawing-sheet-rows"] > span'), (cell) => cell.textContent);
    expect(labels.slice(7, 9)).toEqual(['H', 'J']);
    expect(labels).not.toContain('I');
    expect(labels).not.toContain('O');
    expect(labels.slice(24)).toEqual(['A2', 'B2']);
  });
});

describe('DrawingSheet with IndexedSection', () => {
  it('is a region named by its heading, at the requested level', () => {
    render(<IndexedSection index="A" title="What changed" headingLevel={2} actions={<button type="button">Comment</button>}>content</IndexedSection>);
    expect(screen.getByRole('region', { name: 'What changed' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'What changed' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Comment' })).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('automatically elevates nested IndexedSection to bg-surface-raised via FigureSurfaceContext', () => {
    render(
      <DrawingSheet>
        <IndexedSection index="A" title="Nested Section" />
      </DrawingSheet>,
    );
    const section = screen.getByRole('region', { name: 'Nested Section' });
    expect(section.classList.contains('bg-surface-raised')).toBe(true);
    expect(section.classList.contains('bg-surface-base')).toBe(false);
  });
});
