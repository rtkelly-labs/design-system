import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { FieldAction } from './FieldAction';
import { Input } from './Input';

const classes = (el: Element | null | undefined) => (el?.getAttribute('class') ?? '').split(/\s+/).sort();

describe('FieldAction', () => {
  it("draws a field's own frame and label line, so the two cannot drift apart", () => {
    const { container } = render(
      <>
        <Input label="Title" />
        <FieldAction>
          <Button>Add</Button>
        </FieldAction>
      </>,
    );
    const label = container.querySelector('[data-slot="field-label"]');
    const action = container.querySelector('[data-slot="field-action"]');
    expect(classes(action?.firstElementChild)).toEqual(classes(label));
    // The same frame, but as wide as what it holds rather than the whole row.
    const field = classes(label?.parentElement).filter((c) => c !== 'w-full');
    expect(classes(action)).toEqual([...field, 'w-auto'].sort());
  });

  it('keeps the empty label out of the accessibility tree and off the label slot', () => {
    const { container } = render(
      <FieldAction>
        <Button>Add</Button>
      </FieldAction>,
    );
    const line = container.querySelector('[data-slot="field-action"]')?.firstElementChild;
    expect(line?.getAttribute('aria-hidden')).toBe('true');
    // A line with no text would have no height.
    expect(line?.textContent).toBe('\u00a0');
    expect(container.querySelector('[data-slot="field-label"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
  });

  it('forwards its ref, props and className', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <FieldAction ref={ref} id="submit" className="ms-auto">
        <Button>Add</Button>
      </FieldAction>,
    );
    expect(ref.current?.id).toBe('submit');
    expect(classes(ref.current)).toContain('ms-auto');
  });
});
