import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Step, Steps } from './Steps';

describe('Steps', () => {
  it('renders explicit steps and their body content', () => {
    render(<Steps><Step title="Copy">Copy the source.</Step><Step title="Register" state="now">Export the component.</Step></Steps>);
    expect(screen.getByText('Copy')).toBeTruthy();
    expect(screen.getByText('Export the component.')).toBeTruthy();
    expect(screen.getByText('2 steps.')).toBeTruthy();
  });

  it('renders an empty procedure', () => {
    render(<Steps />);
    expect(screen.getByText('Empty procedure.')).toBeTruthy();
  });

  const markers = (container: HTMLElement) => [...container.querySelectorAll('[data-slot="steps-marker"]')].map((marker) => marker.textContent);

  it('is plain instructions when no step has a state', () => {
    const { container } = render(<Steps><ol><li>Copy</li><li>Register</li></ol></Steps>);
    expect(markers(container)).toEqual(['1', '2']);
    expect(container.querySelector('[aria-current]')).toBeNull();
    expect(screen.queryByText('(Done)')).toBeNull();
  });

  it('says each state in words as well as drawing it', () => {
    const { container } = render(<Steps><ol><li>Copy</li><li><strong>Register</strong></li><li><em>Document</em></li></ol></Steps>);
    expect(markers(container)).toEqual(['1', '2', '3']);
    expect(container.querySelector('[aria-current="step"]')?.textContent).toContain('Register');
    for (const word of ['(Done)', 'Now', '(Next)']) expect(screen.getByText(word)).toBeTruthy();
  });

  it('has a tick for a done step only when strong, and a dashed line to what is left at either weight', () => {
    const { container } = render(<Steps><Step title="Copy" state="done" /><Step title="Register" state="now" /><Step title="Document" state="next" /></Steps>);
    const [done, now] = container.querySelectorAll('[data-slot="steps-marker"]');
    expect(done!.querySelector('svg')?.classList.contains('quiet:hidden')).toBe(true);
    expect(done!.querySelector('span')?.className).toBe('strong:hidden');
    expect(done!.nextElementSibling?.classList.contains('border-dashed')).toBe(false);
    expect(now!.nextElementSibling?.classList.contains('border-dashed')).toBe(true);
  });

  it('takes its own markers, words and weight', () => {
    const { container } = render(<Steps weight="strong" stateLabels={{ now: 'You are here' }}><Step title="Copy" marker="A" state="done" /><Step title="Register" marker="B" state="now" /></Steps>);
    expect(markers(container)).toEqual(['A', 'B']);
    expect(screen.getByText('You are here')).toBeTruthy();
    expect(container.querySelector('[data-slot="steps"]')?.getAttribute('data-weight')).toBe('strong');
  });
});
