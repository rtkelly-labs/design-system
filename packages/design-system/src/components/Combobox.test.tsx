import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox } from './Combobox';
import type { ComboboxProps } from './Combobox';

const OPTIONS = [
  { label: 'Argentina', value: 'ar' },
  { label: 'Côte d’Ivoire', value: 'ci' },
  { label: 'Germany', value: 'de', disabled: true },
  { label: 'Ireland', value: 'ie' },
];

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const field = () => screen.getByRole<HTMLInputElement>('combobox');
const options = () => screen.queryAllByRole('option').map((o) => o.textContent);

async function type(text: string) {
  await act(async () => {
    field().focus();
    // Without an `inputType` Base UI takes it for the browser's autofill, which opens nothing.
    fireEvent.input(field(), { target: { value: text }, inputType: 'insertText' });
    await settle();
  });
}
async function press(key: string) {
  await act(async () => {
    fireEvent.keyDown(field(), { key });
    await settle();
  });
}

function Country(props: Partial<ComboboxProps>) {
  return <Combobox label="Country" name="country" options={OPTIONS} {...props} />;
}

describe('Combobox', () => {
  it('is a combobox named by its label, described by its error', () => {
    render(<Country error="Required" />);
    expect(screen.getByRole('combobox', { name: 'Country' })).toBe(field());
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field().getAttribute('aria-describedby')!.split(' ')[0]!)?.textContent).toContain('Required');
  });

  it('narrows the list as it is typed, whatever the accents, and chooses with Enter', async () => {
    const onValueChange = vi.fn();
    render(<Country onValueChange={onValueChange} />);
    await type('cote');
    expect(options()).toEqual(['Côte d’Ivoire']);
    await press('Enter');
    expect(onValueChange.mock.calls).toEqual([['ci']]);
    expect(field().value).toBe('Côte d’Ivoire');
  });

  it('says so when nothing matches', async () => {
    render(<Country emptyText="No such country" />);
    await type('zz');
    expect(options()).toEqual([]);
    expect(document.querySelector('[data-slot="combobox-empty"]')?.textContent).toContain('No such country');
  });

  it('submits the value and not the label', () => {
    render(<form data-testid="form"><Country defaultValue="ie" /></form>);
    expect(field().value).toBe('Ireland');
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('country')).toBe('ie');
  });

  it('clears to nothing chosen', async () => {
    const onValueChange = vi.fn();
    render(<Country defaultValue="ie" onValueChange={onValueChange} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Clear', hidden: true })); await settle(); });
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(field().value).toBe('');
  });

  it('shows the option a controlled value names, and nothing for an empty one', () => {
    const { rerender } = render(<Country value="ar" />);
    expect(field().value).toBe('Argentina');
    rerender(<Country value="ie" />);
    expect(field().value).toBe('Ireland');
    rerender(<Country value="" />);
    expect(field().value).toBe('');
  });

  it('keeps the option chosen when options are built again on each render', () => {
    const { rerender } = render(<Country value="ar" options={OPTIONS.map((o) => ({ ...o }))} />);
    rerender(<Country value="ar" options={OPTIONS.map((o) => ({ ...o }))} />);
    expect(field().value).toBe('Argentina');
  });

  it('shows and submits its default once options that came later have it', () => {
    const { rerender } = render(<form data-testid="form"><Country defaultValue="ie" options={[]} /></form>);
    expect(field().value).toBe('');
    rerender(<form data-testid="form"><Country defaultValue="ie" /></form>);
    expect(field().value).toBe('Ireland');
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('country')).toBe('ie');
  });

  it('closes on Escape, and on a second leaves the answer alone and the key to the dialog round it', async () => {
    const onKeyDown = vi.fn();
    const onValueChange = vi.fn();
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    render(<div onKeyDown={(event) => onKeyDown(event.key)}><Country defaultValue="ie" onValueChange={onValueChange} /></div>);
    await type('Irel');
    expect(options()).toEqual(['Ireland']);
    await press('Escape');
    expect(options()).toEqual([]);
    onKeyDown.mockClear();
    await press('Escape');
    expect(field().value).toBe('Ireland');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onKeyDown.mock.calls).toEqual([['Escape']]);
  });
});
