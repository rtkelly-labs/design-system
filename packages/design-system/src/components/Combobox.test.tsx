import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, MultiCombobox } from './Combobox';
import type { ComboboxProps, MultiComboboxProps } from './Combobox';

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

  it('closes and drops half a word when Tab leaves the page', async () => {
    render(<Country defaultValue="ie" />);
    await type('Irelandx');
    expect(field().getAttribute('aria-expanded')).toBe('true');
    await press('Tab');
    // The last control on a page: focus goes to the browser, and lands on nothing here.
    await act(async () => {
      field().blur();
      await settle();
    });
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(field().value).toBe('Ireland');
  });

  it('closes when its arrow button is pressed, though the keyboard opened it', async () => {
    render(<Country />);
    await act(async () => field().focus());
    await press('ArrowDown');
    const input = field();
    const arrow = document.querySelector('[data-slot="combobox-trigger"]')!;
    const pressArrow = () => act(async () => {
      fireEvent.pointerDown(arrow, { pointerType: 'mouse' });
      fireEvent.mouseDown(arrow);
      fireEvent.click(arrow);
      await settle();
    });
    await pressArrow();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-hidden')).toBeNull();
    await pressArrow();
    expect(input.getAttribute('aria-expanded')).toBe('true');
  });

  it('lists options under their groups, and narrows inside them', async () => {
    render(
      <Country
        options={[
          { label: 'Any', value: '*' },
          { label: 'Argentina', value: 'ar', group: 'Americas' },
          { label: 'Germany', value: 'de', group: 'Europe' },
          { label: 'Aruba', value: 'aw', group: 'Americas' },
        ]}
      />,
    );
    await type('a');
    expect(options()).toEqual(['Any', 'Argentina', 'Aruba', 'Germany']);
    expect(screen.getAllByRole('group').map((group) => document.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent)).toContain('Americas');
    await type('ger');
    expect(options()).toEqual(['Germany']);
    expect(screen.queryByText('Americas')).toBeNull();
  });
});

describe('Combobox, with options fetched as it is typed', () => {
  const ALL = OPTIONS.filter((option) => !option.disabled);

  it('asks for what is typed, once each, and leaves the narrowing to the caller', async () => {
    const onSearch = vi.fn();
    render(<Country options={ALL} onSearch={onSearch} />);
    await type('emerald');
    expect(onSearch.mock.calls).toEqual([['emerald']]);
    // Not one label holds it: the caller said these match.
    expect(options()).toHaveLength(3);
    await press('Escape');
    expect(onSearch.mock.calls).toEqual([['emerald'], ['']]);
  });

  it('does not search for the label of what was chosen, and starts again once it closes', async () => {
    const onSearch = vi.fn();
    render(<Country options={ALL} onSearch={onSearch} />);
    await type('irel');
    await press('ArrowDown');
    await press('Enter');
    expect(field().value).not.toBe('irel');
    expect(onSearch.mock.calls).toEqual([['irel'], ['']]);
  });

  it('says it is loading, and takes nothing from the list before', async () => {
    const onValueChange = vi.fn();
    render(<Country options={ALL} onSearch={() => {}} loading onValueChange={onValueChange} />);
    await type('ger');
    expect(document.querySelector('[data-slot="combobox-status"]')?.textContent).toContain('Loading…');
    await press('Enter');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps what is chosen when a search takes it off the list', async () => {
    function People() {
      const [found, setFound] = useState(ALL);
      return <form data-testid="form"><Country defaultValue="ie" options={found} onSearch={(text) => setFound(ALL.filter((option) => option.value.startsWith(text)))} /></form>;
    }
    render(<People />);
    await type('ar');
    expect(options()).toEqual(['Argentina']);
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).get('country')).toBe('ie');
  });

  it.each([
    ['one', Combobox, 'Ireland'],
    ['several', MultiCombobox, ''],
  ] as const)('keeps a choice that only the search found: %s', async (_, Kind, text) => {
    // Clearing the search puts the first options back in the same update as the choice.
    function People() {
      const [found, setFound] = useState(ALL.slice(0, 1));
      return <form data-testid="form"><Kind label="Country" name="country" options={found} onSearch={(typed) => setFound(typed ? ALL.slice(2) : ALL.slice(0, 1))} /></form>;
    }
    render(<People />);
    await type('irel');
    await press('Enter');
    expect(field().value).toBe(text);
    expect([...document.querySelectorAll('[data-slot="combobox-chip"]')].map((chip) => chip.textContent)).toEqual(text ? [] : ['Ireland']);
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('country')).toEqual(['ie']);
  });
});

describe('MultiCombobox', () => {
  const Countries = (props: Partial<MultiComboboxProps>) => <MultiCombobox label="Countries" name="country" options={OPTIONS} {...props} />;
  const chosen = () => [...document.querySelectorAll('[data-slot="combobox-chip"]')].map((chip) => chip.textContent);

  it('adds each one chosen, empties the field for the next, and submits them all under one name', async () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><Countries onValueChange={onValueChange} /></form>);
    await type('irel');
    await press('Enter');
    await type('arg');
    await press('Enter');
    expect(onValueChange.mock.calls).toEqual([[['ie']], [['ie', 'ar']]]);
    expect(field().value).toBe('');
    expect(chosen()).toEqual(['Ireland', 'Argentina']);
    expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('country')).toEqual(['ie', 'ar']);
  });

  it('takes one away with its button, with Backspace, or by choosing it again', async () => {
    render(<Countries defaultValue={['ar', 'ci', 'ie']} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Remove Côte d’Ivoire' })); await settle(); });
    expect(chosen()).toEqual(['Argentina', 'Ireland']);
    await act(async () => { field().focus(); await settle(); });
    await press('Backspace');
    expect(chosen()).toEqual(['Argentina']);
    await type('arg');
    await press('Enter');
    expect(chosen()).toEqual([]);
  });

  it('shows a value whose option has not come as itself, and does not lose it', async () => {
    const onValueChange = vi.fn();
    render(<Countries value={['xx']} onValueChange={onValueChange} />);
    expect(chosen()).toEqual(['xx']);
    await type('irel');
    await press('Enter');
    expect(onValueChange.mock.calls).toEqual([[['xx', 'ie']]]);
  });

  it('cannot be changed while it is disabled', () => {
    render(<Countries defaultValue={['ar']} disabled />);
    expect(screen.getByRole('button', { name: 'Remove Argentina' }).getAttribute('aria-disabled')).toBe('true');
  });
});
