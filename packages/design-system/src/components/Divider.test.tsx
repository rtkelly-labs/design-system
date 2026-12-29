import { render } from '@testing-library/react';
import { cloneElement, createRef } from 'react';
import type { ComponentRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { AsciiDivider } from './AsciiDivider';
import { DIVIDER_MARKS, Divider } from './Divider';

describe('Divider', () => {
  it('draws a start cap, a repeating fill and an end cap', () => {
    const { container } = render(<Divider variant="terminal" />);
    const parts = [...container.querySelector('[data-slot="divider"]')!.children];
    expect(parts.map((p) => p.textContent?.slice(0, 2))).toEqual(['//', '==', '//']);
    expect(parts[1]!.getAttribute('data-slot')).toBe('divider-fill');
  });

  it('sizes the fill in whole units with CSS round(), so no glyph is cut', () => {
    const { container } = render(<Divider variant="pencil" />);
    const fill = container.querySelector('[data-slot="divider-fill"]')!;
    expect(fill.className).toContain('round(down');
    expect(fill.textContent!.startsWith(DIVIDER_MARKS.light.fill)).toBe(true);
  });

  it('keeps an explicit pattern as given', () => {
    const { container } = render(<Divider pattern="* * *" />);
    expect(container.querySelector('[data-slot="divider"]')!.textContent).toBe('* * *');
    expect(container.querySelector('[data-slot="divider-fill"]')).toBeNull();
  });

  it('draws no characters unless asked for them', () => {
    const { container } = render(<Divider />);
    expect(container.querySelector('[data-slot="divider"]')!.textContent).toBe('');
    expect(container.querySelector('[data-slot="divider-fill"]')).toBeNull();
  });

  it.each([
    ['a line', <Divider key="d" />],
    ['characters', <Divider key="d" variant="terminal" />],
    ['a pattern', <Divider key="d" pattern="* * *" />],
    ['its old name', <AsciiDivider key="d" variant="pencil" />],
  ])('is decoration whatever it is given, drawn as %s', (_, divider) => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(cloneElement(divider, { ref, id: 'rule', 'aria-hidden': false, 'data-slot': 'mine' }));
    expect(ref.current).toBe(container.firstElementChild);
    expect(ref.current?.id).toBe('rule');
    expect(ref.current?.getAttribute('aria-hidden')).toBe('true');
    expect(ref.current?.getAttribute('data-slot')).toBe('divider');
  });

  // React 19 hands a ref to any component, so only the types say whether it is part of the contract.
  it('takes a ref to its element, under both names', () => {
    expectTypeOf<ComponentRef<typeof Divider>>().toEqualTypeOf<HTMLDivElement>();
    expectTypeOf<ComponentRef<typeof AsciiDivider>>().toEqualTypeOf<HTMLDivElement>();
  });
});
