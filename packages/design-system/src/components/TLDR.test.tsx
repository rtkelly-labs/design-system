import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { TLDR } from './TLDR';

describe('TLDR', () => {
  it('says what it is before the summary', () => {
    const { container } = render(<TLDR><p>Upgrade in two steps.</p></TLDR>);
    expect(container.textContent).toBe('TL;DRUpgrade in two steps.');
    expect(screen.getByText('Upgrade in two steps.').tagName).toBe('P');
  });

  it('gives its frame to the caller', () => {
    const ref = createRef<HTMLDivElement>();
    render(<TLDR ref={ref} id="summary" className="my-2" style={{ borderColor: 'red' }}>Short.</TLDR>);
    expect(ref.current?.getAttribute('data-slot')).toBe('tldr');
    expect(ref.current?.id).toBe('summary');
    expect(ref.current?.className).toContain('my-2');
    expect(ref.current?.className).not.toContain('my-8');
    expect(ref.current?.style.borderColor).toBe('red');
  });
});
