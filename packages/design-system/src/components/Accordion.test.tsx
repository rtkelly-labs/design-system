import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Accordion, AccordionItem } from './Accordion';
import type { AccordionProps } from './Accordion';

function Questions(props: Partial<AccordionProps>) {
  return (
    <Accordion {...props}>
      <AccordionItem value="a" title="First">One</AccordionItem>
      <AccordionItem value="b" title="Second">Two</AccordionItem>
      <AccordionItem value="c" title="Third" disabled>Three</AccordionItem>
    </Accordion>
  );
}

const button = (name: string) => screen.getByRole('button', { name });
const open = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.textContent);
const press = (name: string) => act(async () => { fireEvent.click(button(name)); });

describe('Accordion', () => {
  it('opens one at a time, and closes it again', async () => {
    const onValueChange = vi.fn();
    render(<Questions defaultValue={['a']} onValueChange={onValueChange} />);
    await press('Second');
    expect(open()).toEqual(['Second']);
    await press('Second');
    expect(open()).toEqual([]);
    expect(onValueChange.mock.calls).toEqual([[['b']], [[]]]);
  });

  it('leaves the others open with multiple', async () => {
    render(<Questions multiple defaultValue={['a']} />);
    await press('Second');
    expect(open()).toEqual(['First', 'Second']);
  });

  it('is controlled by value', async () => {
    render(<Questions value={['a']} />);
    await press('Second');
    expect(open()).toEqual(['First']);
  });

  it('does not open a disabled item', async () => {
    render(<Questions />);
    await press('Third');
    expect(open()).toEqual([]);
  });

  it('puts each button in a heading of the level asked for', () => {
    const { rerender } = render(<Questions />);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
    rerender(<Questions headingLevel={2} />);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
  });

  it('keeps closed content in the page, where find-in-page can reach it', () => {
    render(<Questions />);
    const panel = document.querySelector('[data-slot="accordion-item-panel"]')!;
    expect(panel.textContent).toBe('One');
    expect(panel.getAttribute('hidden')).toBe('until-found');
  });
});
