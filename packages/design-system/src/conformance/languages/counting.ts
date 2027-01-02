import { nounForm } from '../../messages/noun';

/**
 * How a test language writes a count. `Category` is every plural category the language has, so a noun with a form
 * missing does not typecheck.
 */
export function counting<Category extends Intl.LDMLPluralRule>(locale: string) {
  type Forms = Readonly<Record<Category | 'other', string>>;
  const numbers = new Intl.NumberFormat(locale);
  const number = (value: number): string => numbers.format(value);
  const plural = (count: number, forms: Forms): string => nounForm(forms, count, locale);
  return { number, plural, counted: (count: number, forms: Forms): string => `${number(count)} ${plural(count, forms)}` };
}
