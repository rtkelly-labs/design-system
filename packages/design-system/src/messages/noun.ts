/**
 * What is counted. A pair is one and several, which is all that English and German have. Another language writes a form
 * for each of its plural categories: `{ one: 'plik', few: 'pliki', many: 'plików', other: 'pliku' }` in Polish.
 */
export type Noun = readonly [one: string, several: string] | NounForms;

/** A form for each plural category the language has (`Intl.PluralRules`). `other` is the one every language has. */
export type NounForms = { readonly other: string } & { readonly [Category in Intl.LDMLPluralRule]?: string };

const rules = new Map<string, Intl.PluralRules>();

/** The form of `noun` that goes with `count` in `locale`: `nounForm(['file', 'files'], 1, 'en')` is `file`. */
export function nounForm(noun: Noun, count: number, locale: string): string {
  let rule = rules.get(locale);
  if (!rule) rules.set(locale, rule = new Intl.PluralRules(locale));
  const category = rule.select(count);
  if ('other' in noun) return noun[category] ?? noun.other;
  return category === 'one' ? noun[0] : noun[1];
}

/**
 * A count, and how the component writes it: `{ count: 12400, written: '12.4k' }`. The count chooses the form of the noun,
 * and what is written is what is drawn. Both have a name, so an i18n library takes it as its values.
 */
export interface ShortCount {
  readonly count: number;
  readonly written: string;
}
