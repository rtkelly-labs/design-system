import type { en } from './en';

/**
 * Every word the package says by itself (ADR 0024): `Messages['modal']['close']`. A message is a string, or a function
 * from its values to a string. The values are one object, and each has a name.
 */
export type Messages = typeof en;

/** Each message by one name: `'modal.close'`. */
export type MessageName = { [Name in keyof Messages]: `${Name}.${keyof Messages[Name] & string}` }[keyof Messages];

/**
 * What each message is given: `MessageValues['runTree.tokenCount']` is `{ count: number; written: string }`. A message
 * that is a string is given nothing. It follows the catalogue, so a typed `t` of any i18n library can be held to it.
 */
export type MessageValues = {
  readonly [Path in MessageName]: Path extends `${infer Name extends keyof Messages}.${infer Key}`
    ? Key extends keyof Messages[Name] ? ValuesOf<Messages[Name][Key]> : never
    : never;
};

type ValuesOf<Message> = Message extends (values: infer Values) => string ? Values : Record<string, never>;

/** A component's own messages, by its name in the catalogue. */
export type MessagesOf<Name extends keyof Messages> = Messages[Name];

/** What `labels` takes: any of one component's messages. */
export type Labels<Name extends keyof Messages> = Partial<Messages[Name]>;

/** What `LocaleProvider` takes: any message of any component. */
export type MessagesOverride = { readonly [Name in keyof Messages]?: Labels<Name> };

/**
 * A component's messages with its `labels` over them. For a component drawn on the server, which reads no provider.
 * One that runs in the browser calls `useMessages`.
 */
export function withLabels<Section extends object>(defaults: Section, labels: Partial<Section> | undefined): Section {
  return labels ? { ...defaults, ...defined(labels) } : defaults;
}

/** Without the keys given as `undefined`, which would otherwise erase a message. */
export function defined<Section extends object>(labels: Partial<Section>): Partial<Section> {
  const kept: Partial<Section> = {};
  for (const key of Object.keys(labels) as (keyof Section)[]) if (labels[key] !== undefined) kept[key] = labels[key];
  return kept;
}
