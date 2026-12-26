import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Inline } from './Inline';
import { Button } from './Button';
import { CONTROL_SIZE_ATTRIBUTE } from '../theme/media';

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('Inline', () => {
  it('declares the control step for its subtree, and nothing when given none', () => {
    const { container } = render(
      <>
        <Inline controlSize="sm">
          <Button>Go</Button>
        </Inline>
        <Inline>
          <Button>Go</Button>
        </Inline>
      </>,
    );
    const [declared, bare] = container.querySelectorAll('[data-slot="inline"]');
    expect(declared.getAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe('sm');
    expect(bare.hasAttribute(CONTROL_SIZE_ATTRIBUTE)).toBe(false);
    // The control is told nothing: it reads the step the container declares.
    expect(classes(declared.querySelector('[data-slot="button"]'))).toContain('h-control');
  });

  it("spaces its items by the step's gap, or the step it is given", () => {
    const { container } = render(
      <>
        <Inline>a</Inline>
        <Inline gap="lg">b</Inline>
        <Inline gap="none">c</Inline>
      </>,
    );
    const [inherited, large, none] = container.querySelectorAll('[data-slot="inline"]');
    expect(classes(inherited)).toContain('gap-control');
    expect(classes(large)).toContain('gap-control-lg');
    expect(classes(large)).not.toContain('gap-control');
    expect(classes(none)).toContain('gap-0');
  });

  it('centres on the control line by default, and wraps', () => {
    const { container } = render(<Inline>a</Inline>);
    const row = container.querySelector('[data-slot="inline"]');
    expect(classes(row)).toEqual(expect.arrayContaining(['flex', 'items-center', 'flex-wrap']));
  });

  it('offers baseline alignment for marks in running text, and a field row', () => {
    const { container } = render(
      <>
        <Inline align="baseline">a</Inline>
        <Inline align="field">b</Inline>
      </>,
    );
    const [baseline, field] = container.querySelectorAll('[data-slot="inline"]');
    expect(classes(baseline)).toContain('items-baseline');
    expect(classes(field)).toContain('items-start');
    // Nothing about its items: a label's height is the field's business.
    expect(field.getAttribute('class')).not.toContain('[');
  });

  it('renders the element asked for, passes props through, and writes no weight', () => {
    const { container } = render(
      <Inline as="ul" aria-label="Tags" className="mt-2">
        <li>a</li>
      </Inline>,
    );
    const row = container.querySelector('ul');
    expect(row?.getAttribute('data-slot')).toBe('inline');
    expect(row?.getAttribute('aria-label')).toBe('Tags');
    expect(classes(row)).toContain('mt-2');
    expect(row?.hasAttribute('data-weight')).toBe(false);
  });
});
