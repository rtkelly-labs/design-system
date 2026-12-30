import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Slide } from './Slide';

const footer = (container: HTMLElement) => container.querySelector('[data-slot="slide-footer"]');

describe('Slide', () => {
  it('prints only what it was given', () => {
    const { container } = render(<Slide title="One stack">Body</Slide>);
    expect(container.textContent).toBe('One stackBody');
    expect(footer(container)).toBeNull();
  });

  it('draws a footer when it has one', () => {
    const { container } = render(<Slide title="One stack" footer="Leeds, 12 March">Body</Slide>);
    expect(footer(container)?.textContent).toBe('Leeds, 12 March');
  });

  it('prints a footer of 0', () => {
    const { container } = render(<Slide footer={0}>Body</Slide>);
    expect(footer(container)?.textContent).toBe('0');
  });

  it.each([null, undefined, false, true, ''])('draws no footer for %j', (empty) => {
    const { container } = render(<Slide footer={empty}>Body</Slide>);
    expect(footer(container)).toBeNull();
  });
});
