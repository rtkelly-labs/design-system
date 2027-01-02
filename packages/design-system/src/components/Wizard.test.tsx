import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Wizard, type WizardStep } from './Wizard';

const STEPS: WizardStep[] = [{ id: 'a', label: 'Who', answer: 'Sam' }, { id: 'b', label: 'When' }, { id: 'c', label: 'Where' }];

// jsdom has no layout to scroll.
beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });

describe('Wizard', () => {
  it('marks the step on screen, and opens only steps whose earlier ones are answered', () => {
    const go = vi.fn();
    render(<Wizard label="Book" steps={STEPS} current="b" onStepChange={go} title="When is it?">…</Wizard>);
    const list = screen.getByRole('navigation', { name: 'Book' });
    expect(within(list).getByText('When').closest('li')?.getAttribute('aria-current')).toBe('step');
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    const who = within(list).getByRole('button', { name: /Who/ });
    expect(within(who).getByRole('img', { name: 'answered' })).toBeTruthy();
    fireEvent.click(who);
    expect(go).toHaveBeenCalledWith('a');
  });
  it('goes back one step, and has no Back on the first', () => {
    const go = vi.fn();
    const { rerender } = render(<Wizard label="Book" steps={STEPS} current="c" onStepChange={go} title="Where?">…</Wizard>);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(go).toHaveBeenCalledWith('b');
    rerender(<Wizard label="Book" steps={STEPS} current="a" onStepChange={go} title="Who?">…</Wizard>);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
  it('moves focus to the new title when the step changes, and leaves it alone at first', () => {
    function Page() {
      const [at, setAt] = useState('a');
      return <Wizard label="Book" steps={STEPS} current={at} onStepChange={setAt} title={`Title ${at}`} next={<button type="button" onClick={() => setAt('b')}>Go on</button>}>…</Wizard>;
    }
    render(<Page />);
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByText('Go on'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Title b' }));
    screen.getByRole('region', { name: 'Title b' });
  });
  it('goes back inside a form without sending it', () => {
    const send = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<form onSubmit={send}><Wizard label="Book" steps={STEPS} current="b" onStepChange={vi.fn()} title="When?">…</Wizard></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(send).not.toHaveBeenCalled();
  });
  it('takes its words from `labels`', () => {
    render(<Wizard label="Buchen" steps={STEPS} current="b" onStepChange={vi.fn()} title="Wann?" labels={{ back: 'Zurück', position: ({ step, steps, name }) => `Schritt ${step} von ${steps}: ${name}` }}>…</Wizard>);
    screen.getByRole('button', { name: 'Zurück' });
    screen.getByText('Schritt 2 von 3: When');
  });
});
