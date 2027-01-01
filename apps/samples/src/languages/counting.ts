import { nounForm } from '@umbound/design-system';
import type { NounForms } from '@umbound/design-system';

/** A count as `locale` writes it, and the form of its noun: `counted('pl')(5, { one: 'plik', few: 'pliki', … })`. */
export function counted(locale: string) {
  const numbers = new Intl.NumberFormat(locale);
  return (count: number, noun: NounForms): string => `${numbers.format(count)} ${nounForm(noun, count, locale)}`;
}
