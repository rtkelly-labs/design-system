/** The languages a sample can be read in, apart from its own English. Every one but Arabic runs left to right. */
export const LANGUAGES = { de: 'German', ar: 'Arabic', pl: 'Polish', ja: 'Japanese', th: 'Thai' } as const;

export type Language = keyof typeof LANGUAGES;

export const isLanguage = (value: unknown): value is Language => typeof value === 'string' && value in LANGUAGES;
export const directionOf = (language: string): 'ltr' | 'rtl' => (language === 'ar' ? 'rtl' : 'ltr');

/** The samples with words in every language, by slug. `pnpm check:stories` draws each of them in all. */
export const TRANSLATED = ['settings'];
