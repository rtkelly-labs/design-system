'use client';

import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { defined } from '../messages/messages';
import type { Messages, MessagesOverride } from '../messages/messages';

interface LocaleContextValue {
  locale: string | undefined;
  messages: MessagesOverride;
}

const NONE: LocaleContextValue = { locale: undefined, messages: {} };
const LocaleContext = createContext<LocaleContextValue>(NONE);

export interface LocaleProviderProps {
  children: ReactNode;
  /**
   * The language numbers, dates, lists and sorting follow, as a BCP 47 tag: `de`, `pt-BR`. The reader's own when left
   * out. Set it when the page is rendered on a server, whose own locale is not the reader's.
   */
  locale?: string;
  /**
   * Words to use instead of the package's English ones, for any part of the catalogue: `{ modal: { close: 'Schließen' } }`.
   * Over the ones of a provider further out, message by message. Keep the object the same between renders.
   */
  messages?: MessagesOverride;
}

/**
 * Says which language the components inside are in, and gives them their words (ADR 0024).
 *
 * The package brings English and no other language. A translation is an object of the same shape as `en`, written by
 * hand or filled from whatever i18n library the application has.
 */
export function LocaleProvider({ children, locale, messages }: LocaleProviderProps) {
  const outer = useContext(LocaleContext);
  const value = useMemo(() => ({ locale: locale ?? outer.locale, messages: messages ? over(outer.messages, messages) : outer.messages }), [outer, locale, messages]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
LocaleProvider.displayName = 'LocaleProvider';

function over(outer: MessagesOverride, inner: MessagesOverride): MessagesOverride {
  const merged: Record<string, object> = { ...outer };
  for (const [name, section] of Object.entries(inner) as [string, object | undefined][]) if (section) merged[name] = { ...merged[name], ...defined(section) };
  return merged as MessagesOverride;
}

/** The locale to format for, or `undefined` for the reader's own. Pass it straight to `Intl`. */
export function useLocale(): string | undefined {
  return useContext(LocaleContext).locale;
}

/**
 * One component's messages: its English, then the provider's, then its own `labels`.
 *
 * @param name the component's name in the catalogue
 * @param defaults its English messages, from `src/messages/en`
 * @param labels the component's `labels` prop
 */
export function useMessages<Name extends keyof Messages>(name: Name, defaults: Messages[Name], labels?: Partial<Messages[Name]>): Messages[Name] {
  const provided = useContext(LocaleContext).messages[name] as Partial<Messages[Name]> | undefined;
  return useMemo(() => (provided || labels ? { ...defaults, ...(provided && defined(provided)), ...(labels && defined(labels)) } : defaults), [defaults, provided, labels]);
}
