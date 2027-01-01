'use client';

import { use } from 'react';
import { useLocale } from '@umbound/design-system';
import { isLanguage, type Language } from './languages';

/**
 * A sample's words: English in its bundle, and the other languages in files of their own.
 *
 * An application has far more text than the design system, so it does not do what the design system does, which is one
 * catalogue handed to a provider. Each app keeps its words beside itself and fetches the one language that is read.
 */
export interface Words<T> {
  en: T;
  load: Record<Language, () => Promise<{ default: T }>>;
}

const fetched = new Map<() => Promise<unknown>, Promise<unknown>>();

/** The words of `LocaleProvider`'s language. It suspends while they are fetched, and never for English. */
export function useWords<T>(words: Words<T>): T {
  const locale = useLocale();
  if (!isLanguage(locale)) return words.en;
  const load = words.load[locale];
  let fetching = fetched.get(load) as Promise<{ default: T }> | undefined;
  if (!fetching) fetched.set(load, fetching = load());
  return use(fetching).default;
}
