import { expectTypeOf, it } from 'vitest';
import type { MessageName, Messages, MessagesOverride, MessageValues } from './messages';
import type { ShortCount } from './noun';

/** A message that takes its values by their place, or takes one that is not an object of named values. */
type Unnamed = {
  [Name in keyof Messages]: {
    [Key in keyof Messages[Name]]: Messages[Name][Key] extends (...values: infer Values) => string
      ? Values extends [infer One] ? (One extends readonly unknown[] ? true : One extends object ? never : true) extends never ? never : `${Name}.${Key & string}` : `${Name}.${Key & string}`
      : never
  }[keyof Messages[Name]]
}[keyof Messages];

it('takes the values of every message by name', () => {
  expectTypeOf<Unnamed>().toEqualTypeOf<never>();
});

it('says what each message is given', () => {
  expectTypeOf<MessageValues['runTree.tokenCount']>().toEqualTypeOf<ShortCount>();
  expectTypeOf<MessageValues['pullRequestPage.wantsToMerge']>().toEqualTypeOf<{ author: string; head: string; base: string }>();
  expectTypeOf<MessageValues['modal.close']>().toEqualTypeOf<Record<string, never>>();
  // @ts-expect-error no message has this name
  expectTypeOf<'runTree.tokens'>().toExtend<MessageName>();
});

it('holds a translation, and a `t` from any library, to those names', () => {
  const t = <Name extends MessageName>(name: Name, values: MessageValues[Name]): string => `${name} ${JSON.stringify(values)}`;
  const translation: MessagesOverride = {
    runTree: {
      tokenCount: (values) => t('runTree.tokenCount', values),
      // @ts-expect-error the value is `count`
      agents: ({ amount }) => `${amount} Agenten`,
      // @ts-expect-error a message takes one object
      running: (count, more) => `${count} ${more}`,
    },
    // @ts-expect-error the value is `filter`
    filterBar: { remove: ({ label }) => t('filterBar.remove', { label }) },
  };
  expectTypeOf(translation).toExtend<MessagesOverride>();
  // @ts-expect-error an old value
  t('runTree.tokenCount', { amount: '12.4k' });
});
