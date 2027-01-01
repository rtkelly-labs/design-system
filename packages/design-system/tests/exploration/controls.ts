/**
 * What must hold for a control that is typed in and picked from: the comboboxes, the date pickers
 * and the tree. Everything in `focus.ts` holds too.
 *
 * Each of these shows one answer in several places: the text in the field, what the form would
 * submit, the marks in the list or the calendar. The properties here say that those places agree.
 * They read what is on the page and name no story, so any story with one of these can be given to it.
 */

import { always, eventually, next, now } from '@antithesishq/bombadil';
import { actions, extract, weighted } from '@antithesishq/bombadil/browser';
import { clicks, waitOnce } from '@antithesishq/bombadil/browser/defaults/actions';
import { did } from './did.ts';
import { pointAt } from './pointing.ts';
import { keepStill } from './settled.ts';

export * from './focus.ts';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A combobox of one answer: its text, what it submits, whether it is in use, and its open list. */
const comboboxes = extract(({ document }) =>
  [...document.querySelectorAll<HTMLInputElement>('[data-slot="combobox-input"]')].map((input) => {
    const field = input.closest('[data-slot="combobox"], [data-slot="combobox-chosen"]');
    const list = document.getElementById(input.getAttribute('aria-controls') ?? '');
    const options = [...(list?.querySelectorAll('[role="option"]') ?? [])];
    const active = input.getAttribute('aria-activedescendant');
    return {
      several: Boolean(field?.matches('[data-slot="combobox-chosen"]')),
      text: input.value,
      open: input.getAttribute('aria-expanded') === 'true',
      used: input === document.activeElement,
      hidden: input.closest('[aria-hidden="true"]') !== null,
      chips: [...(field?.querySelectorAll('[data-slot="combobox-chip"]') ?? [])].map((chip) => chip.getAttribute('aria-label') ?? ''),
      ticked: options.filter((option) => option.getAttribute('aria-selected') === 'true').map((option) => option.textContent ?? ''),
      options: options.map((option) => option.textContent ?? ''),
      busy: Boolean(list?.closest('[aria-busy="true"]')),
      active: active === null ? null : (document.getElementById(active)?.textContent ?? 'an option that is not there'),
    };
  }));

/** The labels ever listed, so a field's text can be told from half a word. */
const listed = extract(({ document, window }) => {
  const kept = window as unknown as { listed?: Set<string> };
  kept.listed ??= new Set([...document.querySelectorAll<HTMLInputElement>('[data-slot="combobox-input"]')].map((input) => input.value));
  for (const option of document.querySelectorAll('[role="option"]')) kept.listed.add(option.textContent ?? '');
  return [...kept.listed];
});

/** A combobox holds one of its options or nothing. Half a word is put back once the reader has left. */
export const comboboxKeepsNoHalfWord = always(
  now(() => comboboxes.current.every(({ used, open }) => used || open)).or(
    eventually(() => comboboxes.current.every(({ used, open, text, several }) => used || open || text === '' || (!several && listed.current.includes(text)))).within(2, 'seconds'),
  ),
);

/** An open list hides the rest of the page from a screen reader, and never the field it belongs to. */
export const fieldIsNeverHidden = always(() => comboboxes.current.every(({ hidden }) => !hidden));

/** Tab closes the list, even where the next stop is out of the page. */
export const tabClosesTheList = always(() => {
  const before = comboboxes.current;
  return next(() => did.current !== 'key 9' || comboboxes.current.every(({ used, open }, index) => used || !open || !before[index]?.open));
});

/** What is highlighted is on the list, so Enter takes something the reader can see. */
export const highlightIsListed = always(() => comboboxes.current.every(({ active, options }) => active === null || options.includes(active)));

/** A chosen option is on the page once, and ticked in the list if the list has it. */
export const chipsMatchTheList = always(() =>
  comboboxes.current.every(({ several, chips, ticked, options }) =>
    !several || (new Set(chips).size === chips.length && ticked.every((label) => chips.includes(label)) && chips.every((label) => !options.includes(label) || ticked.includes(label)))));

/** The date fields of one picker and the calendar open for them. */
const calendar = extract(({ document }) => {
  const grid = document.querySelector('[data-slot="date-picker-grid"]');
  if (!grid) return null;
  const days = [...grid.querySelectorAll<HTMLElement>('[data-slot="date-picker-day"]')];
  const chosen = days.filter((day) => day.closest('td')?.getAttribute('aria-selected') === 'true');
  const box = grid.closest('[role="dialog"]')?.getBoundingClientRect();
  return {
    month: document.querySelector('[data-slot="date-picker-month"]')?.textContent ?? '',
    days: days.length,
    stops: days.filter((day) => day.tabIndex === 0).length,
    /** Base UI takes everything in a popup out of the tab order while focus is outside it. */
    used: grid.closest('[role="dialog"]')?.contains(document.activeElement) ?? false,
    /** The first and last of them, as the calendar reads them out. */
    chosen: chosen.length === 0 ? [] : [chosen[0]!, chosen.at(-1)!].map((day) => day.getAttribute('aria-label') ?? ''),
    /** They are one run of days, with no gap. Typed the wrong way round, a range is its two ends and nothing between. */
    unbroken: chosen.length === 2 || chosen.every((day, index) => index === 0 || days.indexOf(day) === days.indexOf(chosen[index - 1]!) + 1),
    inView: !box || (box.left >= 0 && box.right <= document.documentElement.clientWidth),
    half: document.querySelector('[data-slot="date-range-picker-hint"]')?.textContent?.startsWith('Now') ?? false,
  };
});

const dates = extract(({ document }) =>
  [...document.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="datetime-local"]')].map(({ value, min, max }) => ({ value, min, max })));

/** One tab stop once focus is in it, whole weeks, and the days chosen in one run. */
export const calendarIsWhole = always(() => {
  const at = calendar.current;
  return at === null || ((at.used ? at.stops === 1 : at.stops <= 1) && at.days % 7 === 0 && at.unbroken && at.month !== '');
});

export const calendarIsInView = always(() => calendar.current?.inView ?? true);

/** A field with one day in it is the day the open calendar has chosen, if that day is drawn. */
export const calendarShowsTheField = always(() => {
  const at = calendar.current;
  if (!at || at.half || dates.current.length !== 1 || at.chosen.length === 0) return true;
  const [year, , day] = dates.current[0]!.value.split('T')[0]!.split('-').map(Number);
  return at.chosen[0]!.includes(String(year)) && new RegExp(`\\b${day}\\b`).test(at.chosen[0]!);
});

/** A pick from the calendar, by hand or by Enter, is a real day inside the limits, and a range runs forwards. */
export const picksAreAllowed = always(() => {
  const before = { open: calendar.current !== null, values: dates.current.map(({ value }) => value).join() };
  return next(() => {
    const values = dates.current.map(({ value }) => value);
    if (!before.open || values.join() === before.values || !['Click', 'key 13', 'key 32'].includes(did.current)) return true;
    const good = dates.current.every(({ value, min, max }) => value === '' || (DAY.test(value.split('T')[0]!) && (!min || value >= min) && (!max || value <= max)));
    return good && (values.length < 2 || values.includes('') || values[0]! <= values[1]!);
  });
});

const hasFocus = extract(({ document }) => document.activeElement !== null && document.activeElement !== document.body);
const hadFocus = extract(({ window }) => {
  const kept = window as unknown as { hadFocus?: boolean };
  const before = kept.hadFocus ?? false;
  kept.hadFocus = window.document.activeElement !== window.document.body;
  return before;
});

/** Escape closes what is open and leaves focus on the control, not on the page. */
export const escapeKeepsFocus = always(() => {
  const before = comboboxes.current.some(({ open }) => open) || calendar.current !== null;
  return next(() => {
    if (!before || did.current !== 'key 27' || !hadFocus.current) return true;
    return eventually(() => hasFocus.current).within(1, 'seconds');
  });
});

/** Every row's box, with its level: a branch is ticked when all in it is, and mixed when some is. */
const boxes = extract(({ document }) =>
  [...document.querySelectorAll('[role="treeitem"]')].map((row) => ({
    level: Number(row.getAttribute('aria-level')),
    checked: row.getAttribute('aria-checked'),
    label: row.querySelector('[data-slot="tree-view-label"]')?.textContent ?? '',
  })));
export const branchesAddUp = always(() =>
  boxes.current.every(({ level, checked }, index) => {
    if (checked === null) return true;
    const after = boxes.current.slice(index + 1);
    const end = after.findIndex((row) => row.level <= level);
    const inside = after.slice(0, end < 0 ? undefined : end).filter((row) => row.level === level + 1 && row.checked !== null);
    if (inside.length === 0) return true; // Closed, so what is in it is not here to count.
    const kinds = new Set(inside.map((row) => row.checked));
    return checked === (kinds.size === 1 ? [...kinds][0] : 'mixed');
  }));

const typing = extract(({ document }) => {
  const at = document.activeElement;
  if (at?.matches('input[type="date"], input[type="datetime-local"], input[type="time"]')) return 'a date';
  return at?.matches('[data-slot="combobox-input"], [role="treeitem"]') ? 'words' : null;
});

const press = (code: number, held: { alt?: boolean; shift?: boolean } = {}) => ({ PressKey: { code, ...held } });
const words = actions(() => (typing.current === 'words' ? ['a', 'e', 's', 'pa', 'zz', ' ', 'São'].map((text) => ({ TypeText: { text: { Regexp: text } } })) : []));
const digits = actions(() => (typing.current === 'a date' ? ['1', '3', '0229', '03182026', '2', '9999'].map((text) => ({ TypeText: { text: { Regexp: text } } })) : []));
const controlKeys = actions(() => [press(27), press(8), press(32), press(13), press(33), press(34), press(33, { shift: true }), press(34, { shift: true }), press(40, { alt: true })]);
const arrows = actions(() => [9, 35, 36, 37, 38, 39, 40].map((code) => press(code)));
const back = actions(() => [press(9, { shift: true })]);

const still = actions(() => ['Wait' as const]).when(keepStill);

export const explore = weighted([[1, still], [1, weighted([[5, arrows], [5, controlKeys], [3, words], [3, digits], [1, back], [5, clicks], [2, pointAt], [1, waitOnce]]).when(() => !keepStill())]]);
