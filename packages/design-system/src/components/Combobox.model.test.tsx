import { act, fireEvent, render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Combobox, MultiCombobox } from './Combobox';
import type { ComboboxOption } from './Combobox';

/**
 * Both comboboxes against a model of what is typed, what is listed and what is chosen, with options
 * that are here already, with options a slow server sends, and with options a page has kept from an
 * earlier search and gives at once.
 *
 * Which option is highlighted belongs to Base UI, so it is read from the page. What a press on it
 * does is ours: it is chosen or taken away, its label stays after a search has dropped it from
 * the list, and nothing is taken from a list that answers an older question.
 */

// Each step waits for Base UI to settle, which makes a sequence slow, so there are few.
const NUM_RUNS = Math.max(1, Math.round(Number(process.env.FC_NUM_RUNS ?? 30) / 3));
const TIMEOUT = Math.max(20_000, NUM_RUNS * 1500);
const settle = (ms = 5) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

const ALL: ComboboxOption[] = [
  { value: '1', label: 'Ada', group: 'A' },
  { value: '2', label: 'Dan', group: 'B' },
  { value: '3', label: 'Dana', group: 'A' },
  { value: '4', label: 'Ned', disabled: true },
  { value: '5', label: 'Nia', group: 'B' },
];
const labelOf = (value: string) => ALL.find((option) => option.value === value)!.label;
const matching = (text: string) => ALL.filter((option) => option.label.toLowerCase().includes(text.trim().toLowerCase()));
/** What a search gives. Nothing typed is a few to start from, so a choice can be missing from them. */
const found = (text: string) => (text.trim() ? matching(text) : ALL.slice(0, 2));

type Step =
  /** `prompt`: the server answers before the next step. */
  | { do: 'type'; text: string; prompt: boolean }
  | { do: 'key'; key: 'ArrowDown' | 'ArrowUp' | 'Enter' | 'Escape' | 'Backspace' }
  | { do: 'click option' | 'remove chip'; at: number }
  | { do: 'leave'; to: 'nothing' | 'another control' }
  | { do: 'clear' | 'show options' | 'answer' };

const steps: { weight: number; arbitrary: fc.Arbitrary<Step> }[] = [
  { weight: 4, arbitrary: fc.record({ do: fc.constant('type' as const), text: fc.constantFrom('', 'a', 'd', 'da', 'dan', 'n', 'zz'), prompt: fc.boolean() }) },
  { weight: 6, arbitrary: fc.record({ do: fc.constant('key' as const), key: fc.constantFrom('ArrowDown' as const, 'ArrowUp' as const, 'Enter' as const, 'Enter' as const, 'Escape' as const, 'Backspace' as const) }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constantFrom('click option' as const, 'remove chip' as const), at: fc.nat(4) }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constant('leave' as const), to: fc.constantFrom('nothing' as const, 'another control' as const) }) },
  { weight: 4, arbitrary: fc.record({ do: fc.constantFrom('clear' as const, 'show options' as const, 'answer' as const, 'answer' as const) }) },
];
const uniform = fc.array(fc.oneof(...steps), { minLength: 3, maxLength: 16 });
const swarm = fc.subarray(steps, { minLength: 2 }).chain((subset) => fc.array(fc.oneof(...subset), { minLength: 3, maxLength: 16 }));

async function run(sequence: readonly Step[], { several, from, grouped }: { several: boolean; from: 'here' | 'server' | 'cache'; grouped: boolean }) {
  const said: string[][] = [];
  const server = from !== 'here';
  const asked: string[] = [];
  let answer = () => {};
  const options = grouped ? ALL : ALL.map((option) => ({ value: option.value, label: option.label, disabled: option.disabled }));

  function Harness() {
    const [question, setQuestion] = useState('');
    const [late, setAnswered] = useState('');
    const answered = from === 'cache' ? question : late;
    answer = () => setAnswered(question);
    const listed = server ? options.filter((option) => found(answered).some(({ value }) => value === option.value)) : options;
    const props = {
      label: 'People',
      name: 'person',
      options: listed,
      ...(server && { loading: question !== answered, onSearch: (text: string) => { asked.push(text); setQuestion(text); } }),
    };
    return (
      <form data-testid="form">
        {several ? <MultiCombobox {...props} onValueChange={(next) => said.push(next)} /> : <Combobox {...props} onValueChange={(next) => said.push(next ? [next] : [])} />}
        <button type="button">elsewhere</button>
      </form>
    );
  }
  const { container, unmount } = render(<Harness />);
  const input = () => container.querySelector<HTMLInputElement>('[data-slot="combobox-input"]')!;
  const isOpen = () => input().getAttribute('aria-expanded') === 'true';
  const drawn = () => (isOpen() ? [...document.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]')] : []);
  const highlighted = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '');
  const isLoading = () => from === 'server' && (asked.at(-1) ?? '') !== model.answered;

  const model = { chosen: [] as string[], answered: '', typed: '' };
  const pick = (label: string) => {
    const option = ALL.find((one) => one.label === label)!;
    if (option.disabled) return;
    if (!several) model.chosen = [option.value];
    else if (model.chosen.includes(option.value)) model.chosen = model.chosen.filter((one) => one !== option.value);
    else model.chosen = [...model.chosen, option.value];
  };

  try {
    await act(() => input().focus());
    for (const step of sequence) {
      const wasOpen = isOpen();
      if (step.do === 'type') {
        if (document.activeElement !== input()) act(() => input().focus());
        if (step.text === input().value) continue;
        // Without a type, Base UI takes it for the browser filling the field in.
        fireEvent.input(input(), { target: { value: step.text }, inputType: 'insertText' });
        model.typed = step.text;
        // Emptying the text of a field with one answer takes the answer away.
        if (!several && step.text === '') model.chosen = [];
        if (step.prompt) {
          await settle();
          model.answered = asked.at(-1) ?? '';
          act(() => answer());
        }
      } else if (step.do === 'key') {
        if (document.activeElement !== input()) act(() => input().focus());
        const { key } = step;
        if (key === 'Backspace') {
          // jsdom edits no text, so this stands for the key in an empty field only.
          if (input().value !== '') continue;
          if (several) model.chosen = model.chosen.slice(0, -1);
        }
        const target = highlighted();
        if (key === 'Enter') {
          if (!wasOpen) continue;
          if (target && !isLoading()) pick(target.textContent!);
        }
        fireEvent.keyDown(input(), { key });
      } else if (step.do === 'click option') {
        const option = drawn()[step.at];
        if (!option || isLoading()) continue;
        pick(option.textContent!);
        fireEvent.mouseMove(option);
        fireEvent.click(option);
      } else if (step.do === 'remove chip') {
        const chip = container.querySelectorAll<HTMLElement>('[data-slot="combobox-chip"]')[step.at];
        if (!chip) continue;
        model.chosen = model.chosen.filter((_, index) => index !== step.at);
        fireEvent.click(chip.querySelector('[data-slot="combobox-chip-remove"]')!);
      } else if (step.do === 'clear') {
        const clear = container.querySelector<HTMLElement>('[data-slot="combobox-clear"]');
        if (!clear) continue;
        model.chosen = [];
        fireEvent.click(clear);
      } else if (step.do === 'show options') {
        const arrow = container.querySelector('[data-slot="combobox-trigger"]')!;
        // With no pointer, Base UI takes the press for a keyboard's, and closes a list it leaves open for a mouse.
        fireEvent.pointerDown(arrow, { pointerType: 'mouse' });
        fireEvent.mouseDown(arrow);
        fireEvent.click(arrow);
        // The list opens in the next frame.
        await settle(20);
      } else if (step.do === 'leave') {
        if (document.activeElement !== input()) continue;
        fireEvent.keyDown(input(), { key: 'Tab' });
        // Tab from the last control on a page lands on nothing.
        act(() => (step.to === 'nothing' ? input().blur() : screen.getByText('elsewhere').focus()));
      } else {
        model.answered = asked.at(-1) ?? '';
        act(() => answer());
      }
      if (from === 'cache') model.answered = asked.at(-1) ?? '';
      await settle();

      expect(said.at(-1) ?? [], 'what the caller is given').toEqual(model.chosen);
      expect(new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('person').filter(Boolean), 'what the form submits').toEqual(model.chosen);
      if (several) {
        const chips = [...container.querySelectorAll('[data-slot="combobox-chip"]')].map((chip) => chip.textContent);
        expect(chips, 'a chosen option keeps its label').toEqual(model.chosen.map(labelOf));
      }
      if (step.do === 'leave') expect(isOpen(), 'the list is closed').toBe(false);
      if (step.do === 'show options') expect(isOpen(), 'the arrow button opens a closed list and closes an open one').toBe(!wasOpen);
      expect(input().closest('[aria-hidden="true"]'), 'the field is there for a screen reader').toBeNull();
      if (!isOpen()) {
        if (step.do === 'leave') expect(input().value, 'half a word is put back').toBe(several ? '' : model.chosen.map(labelOf).join());
        if (server) expect(asked.at(-1) ?? '', 'the next opening starts from the options for nothing typed').toBe('');
      }
      expect(asked.filter((text, index) => text === (asked[index - 1] ?? '')), 'asked twice running').toEqual([]);
      for (const option of drawn()) {
        expect(option.getAttribute('aria-selected') === 'true', `${option.textContent} is ticked`).toBe(model.chosen.map(labelOf).includes(option.textContent!));
      }
      if (server && isOpen()) expect(drawn().map((option) => option.textContent).sort(), 'the last answer is listed').toEqual(found(model.answered).map((option) => option.label).sort());
      if (highlighted()) expect(drawn()).toContain(highlighted());
    }
  } finally {
    unmount();
    await settle();
  }
}

describe.each([['Combobox', false], ['MultiCombobox', true]] as const)('%s model', (_, several) => {
  it.each([
    ['options that are here', 'uniform', uniform, ['here']],
    ['options that are here', 'swarm', swarm, ['here']],
    ['options a search finds', 'uniform', uniform, ['server', 'cache']],
    ['options a search finds', 'swarm', swarm, ['server', 'cache']],
  ] as const)('agrees with the model on %s, under %s steps', async (_options, _mix, sequence, kinds) => {
    await fc.assert(
      fc.asyncProperty(sequence, fc.constantFrom(...kinds), fc.boolean(), (all, from, grouped) => run(all, { several, from, grouped })),
      { numRuns: NUM_RUNS, verbose: true },
    );
  }, TIMEOUT);
});
