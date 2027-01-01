---
status: accepted
---

# What a consumer may change, and how that is held

## Context

An app drifts from the system in small steps: a badge made smaller in one header, a button's border removed in one list. Each
works, none is seen from here, and the next change to the component lands on top of them. Slot names are public
([0020](./0020-styling-lives-in-tsx.md)) and roles can be changed ([0017](./0017-type-is-asked-for-by-role.md)), so what was
missing is where that stops.

## Decision

1. **An app places a part. It does not restyle one.** It may select a `data-slot` to find a part, place it, size it or hide
   it. A part's colour, edge, type and padding are changed by prop, and a look no prop gives is a change to the system.
2. **An app may set these variables, and no other `--ds-*`:** the type settings and every field of a role
   (`--ds-role-*`, `--ds-font-*`, `--ds-weight-*`, `--ds-word-*`), and where a focus ring sits (`--ds-focus-color`,
   `--ds-focus-offset`).
3. **`ds-lint` holds this, with the rules for type and colour, and it is in the package.** A rule in a package of its own
   could be at another version than the parts it is about. An app that has the system has its rules, and a new version
   brings the new ones.
4. **An app runs it in CI at zero.** One that has findings already starts a list with `--adopt`, once for each rule, and the
   list only shrinks: an entry with nothing left fails, and so does one more of the same.
5. **The samples prove the rules.** They are consumers ([0023](./0023-samples-are-a-workspace-package.md)) and run `ds-lint`
   as any app does. Each mistake a rule is for is planted in every page of them, and so is each mistake no rule finds yet,
   so what the rules miss is known and not assumed.

## Consequences

- An app's `data-slot` names are its own. The rule knows the system's from `api/slots.txt`, which is published for it.
- A `className` may set what a component leaves alone, and not write over what it sets: a colour on an icon passes, and
  padding on a `Card` does not. What each component sets is read from the component as it is drawn, into `api/looks.txt`, so
  nobody keeps a list of what is allowed.
- The words in a `TableCell` are the app's own, so their colour and role are too. Its padding follows the reader's density.

## Alternatives considered

- **Refuse every selector on a slot.** Placing a part inside another needs one, and 0020 promises it.
- **An app made for testing the rules.** It holds the code its author thought of. Real pages are where a rule is wrong.
- **Cascade layers that an app cannot win.** An exception would then need a fork, and not a line with a reason.
