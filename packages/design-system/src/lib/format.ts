/**
 * Numbers, dates and order, written for a locale (ADR 0024). Every one goes through `Intl`, and each formatter is made
 * once: making one costs far more than using it, and a table makes thousands of calls.
 *
 * Pure and without React, so a server component or a script can call it.
 */

/**
 * The locale when none is given, for anything a server may draw: English, as the words are. A server and a browser
 * then write the same thing, which the reader's own locale would not promise.
 */
const ENGLISH = 'en';

const numbers = new Map<string, Intl.NumberFormat>();
const dates = new Map<string, Intl.DateTimeFormat>();
const collators = new Map<string, Intl.Collator>();

function once<Made>(made: Map<string, Made>, locale: string | undefined, options: object | undefined, make: () => Made): Made {
  const key = `${locale ?? ''}|${options ? JSON.stringify(options) : ''}`;
  let found = made.get(key);
  if (!found) {
    found = make();
    made.set(key, found);
  }
  return found;
}

/** A number for `locale`: `1,204` in `en`, `1.204` in `de`. English when `locale` is left out. */
export function formatNumber(value: number, locale: string | undefined = ENGLISH, options?: Intl.NumberFormatOptions): string {
  return once(numbers, locale, options, () => new Intl.NumberFormat(locale, options)).format(value);
}

/** A date for `locale`. English when `locale` is left out. */
export function formatDateTime(time: number | Date, locale: string | undefined = ENGLISH, options?: Intl.DateTimeFormatOptions): string {
  return once(dates, locale, options, () => new Intl.DateTimeFormat(locale, options)).format(time);
}

/**
 * Which of two pieces of text comes first for `locale`, for `Array.sort`. Text from data is put in order with this and
 * never by changing its case. English when `locale` is left out.
 */
export function compareText(locale: string | undefined = ENGLISH, options?: Intl.CollatorOptions): (a: string, b: string) => number {
  return once(collators, locale, options, () => new Intl.Collator(locale, options)).compare;
}
