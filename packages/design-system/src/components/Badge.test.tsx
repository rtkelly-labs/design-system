import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('writes a state in capitals, and a category as it is given', () => {
    render(<><Badge accent="success">Passing</Badge><Badge accent="secondary">Library</Badge></>);
    expect(screen.getByText('Passing').className).toContain('uppercase');
    expect(screen.getByText('Library').className).not.toContain('uppercase');
  });

  it('lets the caller say whether it is a state', () => {
    render(<><Badge status accent="secondary">Paused</Badge><Badge status={false} accent="info">Beta</Badge></>);
    expect(screen.getByText('Paused').className).toContain('uppercase');
    expect(screen.getByText('Beta').className).not.toContain('uppercase');
  });

  it('fills a warning and a danger, and gives the rest their colour as ink', () => {
    render(<><Badge accent="danger">Failed</Badge><Badge accent="success">Passed</Badge></>);
    expect(screen.getByText('Failed').hasAttribute('data-filled')).toBe(true);
    expect(screen.getByText('Failed').style.color).toBe('');
    expect(screen.getByText('Passed').hasAttribute('data-filled')).toBe(false);
    expect(screen.getByText('Passed').style.color).toBe('var(--ds-intent-success)');
  });

  it('lets the caller win on class and style, and passes the rest on', () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Badge ref={ref} className="px-4" style={{ color: 'red' }} title="Since Monday">New</Badge>);
    expect(ref.current).toBe(screen.getByTitle('Since Monday'));
    expect(ref.current?.className).toContain('px-4');
    expect(ref.current?.className).not.toContain('px-[0.6rem]');
    expect(ref.current?.style.color).toBe('red');
  });
});
