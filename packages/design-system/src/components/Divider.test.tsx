import { render } from '@testing-library/react';
import { createRef } from 'react';
import type { ComponentRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Divider } from './Divider';

function divider(node: React.ReactElement) {
  return render(node).container.querySelector('[data-slot="divider"]')!;
}

describe('Divider', () => {
  it('draws a line and no characters', () => {
    const rule = divider(<Divider />);
    expect(rule.textContent).toBe('');
    expect(rule.className).toContain('border-t');
  });

  it('lets the caller set the space around it', () => {
    const rule = divider(<Divider className="my-2" />);
    expect(rule.className).toContain('my-2');
    expect(rule.className).not.toContain('my-6');
  });

  it('is decoration whatever it is given, and passes the rest on', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Divider ref={ref} {...{ id: 'rule', 'aria-hidden': false, 'data-slot': 'mine' }} />);
    expect(ref.current).toBe(container.firstElementChild);
    expect(ref.current?.id).toBe('rule');
    expect(ref.current?.getAttribute('aria-hidden')).toBe('true');
    expect(ref.current?.getAttribute('data-slot')).toBe('divider');
    // React 19 hands a ref to any component, so only the types say whether it is part of the contract.
    expectTypeOf<ComponentRef<typeof Divider>>().toEqualTypeOf<HTMLDivElement>();
  });
});
