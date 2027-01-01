import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { SectionContainer } from './SectionContainer';

describe('SectionContainer', () => {
  it('lets the caller set the width', () => {
    const ref = createRef<HTMLElement>();
    render(<SectionContainer ref={ref} className="max-w-7xl">Wide</SectionContainer>);
    expect(ref.current?.className).toContain('max-w-7xl');
    expect(ref.current?.className).not.toContain('max-w-3xl');
    expect(ref.current?.className).toContain('mx-auto');
  });

  it('is a section that can be named and linked to', () => {
    const ref = createRef<HTMLElement>();
    render(<SectionContainer ref={ref} id="pricing" aria-label="Pricing">Plans</SectionContainer>);
    expect(ref.current?.tagName).toBe('SECTION');
    expect(ref.current?.id).toBe('pricing');
    expect(ref.current?.getAttribute('aria-label')).toBe('Pricing');
  });
});
