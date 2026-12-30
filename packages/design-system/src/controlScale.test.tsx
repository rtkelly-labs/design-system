import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './components/Button';
import { FilterBar } from './components/FilterBar';
import { Input } from './components/Input';
import { Pagination } from './components/Pagination';
import { Select } from './components/Select';
import { TimeRangePicker, TimeRangeProvider } from './components/TimeRange';
import { CONTROL_SIZES } from './theme/media';
import type { ControlSize } from './theme/media';

/**
 * The cheap half of ADR 0011: every inline control's box is a step of the one
 * control scale, by class. The geometry half — that the boxes really are one
 * height and one centre line in a browser — is `Control rows` in
 * `tests/visual.spec.ts`. This catches the regression that started it: a
 * control sized by its own padding (`py-3`) or a fixed height of its own
 * (`h-7`), which no other control could match except by coincidence.
 */

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

/**
 * A control box: the step's height, and no vertical padding deciding it.
 * `inherit` is the current step a container declares (ADR 0012): `h-control`.
 */
function expectStep(el: Element | null, size: ControlSize | 'inherit', label: string) {
  expect(el, label).not.toBeNull();
  const list = classes(el);
  const height = size === 'inherit' ? 'h-control' : `h-control-${size}`;
  expect(list, `${label}: ${height}`).toContain(height);
  const padding = list.filter((c) => /^(py|pt|pb|p)-(?!0$)/.test(c));
  expect(padding, `${label}: vertical padding sizes it`).toEqual([]);
  const fixed = list.filter((c) => /^h-(?!control(-|$))/.test(c));
  expect(fixed, `${label}: a height off the scale`).toEqual([]);
}

describe('every inline control takes a step of the control scale', () => {
  for (const size of CONTROL_SIZES) {
    it(`Button, Input and Select agree at ${size}`, () => {
      const { container } = render(
        <>
          <Button size={size}>GO</Button>
          <Input size={size} aria-label="Find" />
          <Input size={size} aria-label="Native" type="search" />
          <Select size={size} aria-label="Pick" options={[{ value: 'a', label: 'A' }]} />
          <Select size={size} native aria-label="Native pick" options={[{ value: 'a', label: 'A' }]} />
          <TimeRangeProvider now={0}>
            <TimeRangePicker size={size} />
          </TimeRangeProvider>
        </>,
      );
      expectStep(container.querySelector('[data-slot="button"]'), size, 'Button');
      for (const field of container.querySelectorAll('[data-slot="field-control"]')) {
        expectStep(field, size, `field ${field.tagName.toLowerCase()}`);
        expect(classes(field), 'field type').toContain(`text-control-${size}`);
      }
      expectStep(container.querySelector('[data-slot="select-trigger"]'), size, 'Select trigger');
      expect(classes(container.querySelector('[data-slot="select-trigger"]'))).toContain(`text-control-${size}`);
      expectStep(container.querySelector('[data-slot="time-range-presets"]'), size, 'TimeRangePicker presets');
      expect(classes(container.querySelector('[data-slot="button"]'))).toContain(`text-control-${size}`);
    });
  }

  it('makes each icon square the step it is named against', () => {
    const squares = { 'icon-xs': 'xs', icon: 'sm', 'icon-touch': 'md', 'icon-lg': 'lg' } as const;
    for (const [icon, size] of Object.entries(squares)) {
      const { container, unmount } = render(
        <Button size={icon as keyof typeof squares} aria-label="Close">
          x
        </Button>,
      );
      const button = container.querySelector('[data-slot="button"]');
      expectStep(button, size, icon);
      expect(classes(button), icon).toContain(`w-control-${size}`);
      unmount();
    }
  });

  it('gives an unsized control the inherited step, so unsized controls agree (ADR 0012)', () => {
    const { container } = render(
      <>
        <Button>GO</Button>
        <Input aria-label="Find" />
        <Select aria-label="Pick" options={[{ value: 'a', label: 'A' }]} />
        <TimeRangeProvider now={0}>
          <TimeRangePicker />
        </TimeRangeProvider>
      </>,
    );
    for (const el of container.querySelectorAll('[data-slot="button"], [data-slot="field-control"], [data-slot="select-trigger"]')) {
      expectStep(el, 'inherit', el.getAttribute('data-slot') ?? '');
      expect(classes(el)).toContain('text-control');
      expect(classes(el).some((c) => /^(h|text)-control-/.test(c)), 'no named step besides').toBe(false);
    }
    expectStep(container.querySelector('[data-slot="time-range-presets"]'), 'inherit', 'TimeRangePicker presets');
  });

  it('draws a square of the inherited step, or of the step it is given', () => {
    const { container } = render(
      <>
        <Button square aria-label="Settings">
          x
        </Button>
        <Button square size="lg" aria-label="Close">
          x
        </Button>
      </>,
    );
    const [inherited, large] = container.querySelectorAll('[data-slot="button"]');
    expectStep(inherited, 'inherit', 'square');
    expect(classes(inherited)).toContain('w-control');
    expectStep(large, 'lg', 'square lg');
    expect(classes(large)).toContain('w-control-lg');
  });

  it('sizes the composites on the inherited step', () => {
    const { container } = render(
      <>
        <FilterBar label="Filter" />
        <Pagination totalPages={5} currentPage={2} onPageChange={() => {}} />
      </>,
    );
    expect(classes(container.querySelector('[data-slot="filter-bar-field"]'))).toContain('min-h-control');
    const parts = container.querySelectorAll('[data-slot="pagination-end"], [data-slot="pagination-page"], [data-slot="pagination-status"], [data-slot="pagination-ellipsis"]');
    expect(parts.length).toBeGreaterThan(3);
    for (const part of parts) expectStep(part, 'inherit', part.getAttribute('data-slot') ?? '');
  });

  it('keeps a textarea growing with its rows rather than fixed to a step', async () => {
    const { TextArea } = await import('./components/Input');
    const { container } = render(<TextArea aria-label="Notes" />);
    const area = container.querySelector('textarea');
    expect(classes(area).filter((c) => c.startsWith('h-'))).toEqual([]);
  });
});
