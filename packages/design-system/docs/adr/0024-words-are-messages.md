---
status: accepted
---

# Every word is a message, and the consumer can replace it

## Context

The package wrote its words where it drew them: `aria-label="Close dialog"`, `n === 1 ? 'use' : 'uses'`,
`value.toLocaleString('en')`. A consumer in another language could change the few a prop happened to cover, each under
a name of its own, and none of the rest. A sentence joined from fragments fixed English word order, so even those could
not be translated.

Other systems answer this by shipping their own translations (React Aria), or by naming a message format. Both decide
something that is the consumer's: which languages, and which i18n library.

## Decision

**Every word the package draws or reads out is a message in one English catalogue, and a consumer can replace any of
them. The package names no i18n library, no message format, and ships no language but English.**

1. **A message is a string, or a function from its values to a string.** `modal.close` is `'Close dialog'`, and
   `combobox.remove` is `(label) => …`. There is one function for each sentence, so word order and plurals are the
   translation's. Nothing is joined from fragments.
2. **The catalogue is plain TypeScript, in `src/messages`, and its type is the contract.** `Messages` is what a
   translation has to fill, and a key that is renamed fails the consumer's typecheck. A consumer's own library goes
   inside the functions: i18next, FormatJS, Lingui, MessageFormat 2 or nothing at all.
3. **`LocaleProvider` replaces messages for everything inside it**, and takes any part of the catalogue. Providers nest,
   and the nearest one wins for each message.
4. **`labels` replaces them for one component.** Every component with messages takes it, and it goes before the
   provider.
5. **A component drawn on the server reads no provider.** It takes `labels` and `locale` as props, and is English
   without them. A function cannot be passed from a server component to a client one, so an application sets its
   `LocaleProvider` in a `'use client'` file of its own.
6. **What the author writes for one use is a prop, and what the component says by itself is a message.**
   `confirmLabel` names this dialog's action and stays a prop. Its default is a message.
7. **The locale has one source.** `LocaleProvider` takes a `locale`, and a number, date, list or sort that stands alone
   is formatted for it with `Intl`, through `src/lib/format`. Left out, it is English, as the words are, so a server and a
   browser write the same page. The date pickers follow the provider unless given a `locale` of their own, and with
   neither they follow the reader, since a calendar is drawn only once the browser has the page.
8. **A number inside a sentence is the sentence's.** The English catalogue formats it for English, and a French one for
   French, whatever the locale of the page.
9. **Case is written, not computed.** A label has its capital in the catalogue. Text from data is compared with
   `Intl.Collator` and never by changing its case, because lower case does not keep a string's length. A key or an
   identifier is compared as written.
10. **The brand faces draw Latin, and a consumer adds a face for another script.** Each stack has a place after the
    package's own faces and symbols and before the system's: `--ds-font-body-more`, `--ds-font-display-more`,
    `--ds-font-mono-more`. No character the package draws itself changes, and a script it does not cover is no longer
    left to the operating system. `--font-barlow` and `--font-jetbrains-mono` still replace a face outright.
11. **`pnpm check:visible-text` holds this.** It reads every component for a literal a reader would meet: text between
    tags, `aria-label`, `title`, `placeholder`, `alt`, a prop or default named like one, and any sentence. A file that
    still has some is listed with its count, which only falls. A page of sample content is excused by name, with its
    reason.

## Consequences

- A server-rendered application cannot translate a server component in one place. It passes `labels` where it draws
  one.
- The catalogue is public. Adding a message is a minor change and renaming one is a breaking one.
- The check cannot see a lower-case fragment built outside JSX and outside a prop with a name it knows. It finds
  the places words are drawn, not every string.
- Right-to-left layout is decided in [0025](./0025-layout-follows-the-reading-direction.md).
- A script that needs taller lines or no tracking is set by its consumer until one needs it from the package.
