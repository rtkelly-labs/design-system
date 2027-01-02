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
them. The package names no i18n library, no message format, and ships no language but English. The translations, and
what a reader is shown in the end, are the consumer's. What is ours is that every component can be translated, and we
prove that on a few languages chosen for the trouble they cause.**

1. **A message is a string, or a function from its values to a string.** `modal.close` is `'Close dialog'`, and
   `combobox.remove` is `({ label }) => …`. There is one function for each sentence, so word order and plurals are the
   translation's. Nothing is joined from fragments. Where a sentence has an element in it, such as a branch drawn as
   code, the message still takes the value and returns a string: `sentence` in `src/lib` gives it a mark for each value
   and draws the element at the mark. So a catalogue holds no JSX, and any i18n library can fill it. A sentence that an
   author may want to say otherwise is a message to replace in `labels`, never a prop for the word in the middle of it.
2. **The catalogue is plain TypeScript, in `src/messages`, and its type is the contract.** `Messages` is what a
   translation has to fill, and a key that is renamed fails the consumer's typecheck. A consumer's own library goes
   inside the functions: i18next, FormatJS, Lingui, MessageFormat 2 or nothing at all.
3. **The values of a message are one object, and each has a name, also when there is one.** A translation takes them
   apart by name, so one that is renamed or gone fails its typecheck, and two of the same type cannot change places. An
   i18n library takes the object as it is. `MessageValues` says what each message is given, by the message's name, and is
   read from the catalogue, so a typed `t` is held to it. A value whose type changes gets a new name. What a type cannot
   see is the object itself in a template string, which says `[object Object]`: `pnpm check:object-in-text` sees it here,
   and a consumer has the same rule in `typescript-eslint`.
4. **`LocaleProvider` replaces messages for everything inside it**, and takes any part of the catalogue. Providers nest,
   and the nearest one wins for each message.
5. **`labels` replaces them for one component.** Every component with messages takes it, and it goes before the
   provider.
6. **A component drawn on the server reads no provider.** It takes `labels` and `locale` as props, and is English
   without them. A function cannot be passed from a server component to a client one, so an application sets its
   `LocaleProvider` in a `'use client'` file of its own.
7. **What the author writes for one use is a prop, and what the component says by itself is a message.**
   `confirmLabel` names this dialog's action and stays a prop. Its default is a message.
8. **The locale has one source.** `LocaleProvider` takes a `locale`, and a number, date, list or sort that stands alone
   is formatted for it with `Intl`, through `src/lib/format`. Left out, it is English, as the words are, so a server and a
   browser write the same page. The date pickers follow the provider unless given a `locale` of their own, and with
   neither they follow the reader, since a calendar is drawn only once the browser has the page.
9. **A number inside a sentence is the sentence's.** The English catalogue formats it for English, and a French one for
   French, whatever the locale of the page.
10. **Case is written, not computed.** A label has its capital in the catalogue. Text from data is compared with
   `Intl.Collator` and never by changing its case, because lower case does not keep a string's length. A key or an
   identifier is compared as written.
11. **The brand faces draw Latin, and a consumer adds a face for another script.** Each stack has a place after the
    package's own faces and symbols and before the system's: `--ds-font-body-more`, `--ds-font-display-more`,
    `--ds-font-mono-more`. No character the package draws itself changes, and a script it does not cover is no longer
    left to the operating system. `--font-barlow` and `--font-jetbrains-mono` still replace a face outright.
12. **`pnpm check:visible-text` holds this.** It reads every component for a literal a reader would meet: text between
    tags, `aria-label`, `title`, `placeholder`, `alt`, a prop or default named like one, and any sentence. A file that
    still has some is listed with its count, which only falls. A page of sample content is excused by name, with its
    reason.
13. **What is counted can have every form its language has.** A noun an author gives is a pair, which is enough for
    English, or a form for each plural category: `{ one, few, many, other }` in Polish. `nounForm` picks the one that goes
    with a count, and a translation uses it too. A number the component writes itself is given as a `ShortCount`,
    `{ count: 12400, written: '12.4k' }`: the count chooses the form and the written one is said. They are named, so that an
    i18n library takes them as they are.
14. **The package is tested in real languages, and publishes none of them.** They are in `src/conformance/languages`, each
    for what it does to a layout or a sentence: long words, right to left, several plural forms, a script with no spaces,
    marks above and below a letter. A machine wrote them and no reader has checked them, so they show what the
    components support and are not a translation to copy. A new one is added for a trouble the others do not cause.
15. **Every component draws in every test language, and CI holds it.** The languages are typed as the catalogue is, so a
    message added in English does not typecheck until each has it. One test draws every component from every story's props
    and fails on a message that throws or loses a value it was given. Another opens it in a browser and fails where a
    language makes the page wider than its window, or a text wider than its own box, and English does not.
16. **The samples are translated by themselves.** An application's words are most of its text, and how to keep them is its
    own choice, so `apps/samples` is a consumer like any other: its translations are its own, for its text and for the
    components it uses. It takes nothing from the package's test languages, and the package's tests know nothing of it.

## Consequences

- A server-rendered application cannot translate a server component in one place. It passes `labels` where it draws
  one.
- The catalogue is public. Adding a message is a minor change and renaming one is a breaking one.
- Adding a message costs a line in each test language. That is the price of knowing it can be translated.
- The check cannot see a lower-case fragment built outside JSX and outside a prop with a name it knows. It finds
  the places words are drawn, not every string.
- Right-to-left layout is decided in [0025](./0025-layout-follows-the-reading-direction.md).
- A script that needs taller lines or no tracking is set by its consumer until one needs it from the package.
