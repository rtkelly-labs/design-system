/**
 * How the English catalogue writes a count. A translation brings its own: these are English's rules, and nothing
 * outside `src/messages/en` calls them.
 */
import type { ShortCount } from './noun';

const rules = new Intl.PluralRules('en');
const numbers = new Intl.NumberFormat('en');

/** `one` for 1 and `other` for the rest: `plural(n, 'span', 'spans')`. */
export const plural = (count: number, one: string, other: string): string => (rules.select(count) === 'one' ? one : other);

/** A number as English writes it: `1,204`. */
export const number = (value: number): string => numbers.format(value);

/** A number and its noun: `1 span`, `1,204 spans`. */
export const counted = (count: number, one: string, other: string): string => `${number(count)} ${plural(count, one, other)}`;

/** A count written short, and its noun: `1 token`, `12.4k tokens`. */
export const short = ({ count, written }: ShortCount, one: string, other: string): string => `${written} ${plural(count, one, other)}`;
