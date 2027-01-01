---
status: proposed
---

# Type is asked for by role

Extends [ADR 0001](./0001-hues-declared-below-roles.md) from colour to type, and uses the container
pattern of [ADR 0012](./0012-the-container-owns-composition.md).

## Context

A colour is addressed by its job, and type was not: each component picked a font, a size and a weight. Nothing said which
of those were the same idea, so they drifted, and one decision about type was an edit in dozens of files.

## Decision

**Two layers.**

1. **Settings**: the heading, text and code fonts, the normal and strong weights, and the space
   between words. They are custom properties, so a level, a page or a container can swap them.
2. **Roles**: `heading-1` to `heading-4`, `body`, `label`, `note`, `data`, `stat`, `code`, `status`, `group`. A component
   writes `type-label`, never a font, a size or a weight.

**A container picks the sizes.** `data-type-set="page"` is for reading and is the default; `dense` is
for screens you work in, declared on the `AppShell` round them. The nearest declaration wins. No set has text below 13px.

**Swapping is by custom property, where it is needed.** Overriding a setting (`--ds-font-mono`) moves
every role on it. Overriding one role (`--ds-role-label-strength`) moves that role. Both apply to
everything inside the element that declares them.

**The names are ours, and the values are defaults.** A consumer can change every field of every role:
its font, size, line height, strength, letter and word space, case and figures. They can also change
what a set holds, or write one of their own under any name:

```css
[data-type-set="reading"] {
  --ds-role-body-size: 1.125rem;
  --ds-role-heading-1-case: none;
}
```

What the system keeps is which role a component's text has, so that a change reaches every place that
means the same thing. A test holds that no field is fixed. The defaults: labels are strong, and
nothing is below 13px.

**A role sets its own font on any tag.** `styles.css` forces a font on bare headings and code, so a
role's font and word space are `!important` inside the utilities layer. Change them by variable; a
`font-*` utility beside a role does nothing.

**Headings have four levels, by where they sit.** `heading-1` titles the page, `heading-2` a section of
it, `heading-3` a dialog, a panel or a large card, and `heading-4` a small card, a note or a tier. The
number says how large a heading is drawn, not which tag it has: the outline picks `h2` or `h3`, so
nobody skips a tag to get a size.

**A heading breaks a word longer than its line**, so a long word in any language, or a name with no spaces,
stays inside its box. The other roles do not: in a button, a badge or a table it lets columns shrink until short
words break too. A component with one of those says so itself.

**Hyphens in headings are a setting, and off** unless the page already hyphenates its text. `--ds-heading-hyphens: auto` breaks a long word at a syllable, by
the page's `lang`. It is off because an English title rarely needs one. Words under twelve letters do not
get one, so a word that fits on the next line stays whole; Safari has no such limit. The browser brings the word lists and
does not have every language. Set it on the page: a dialog or a popover is drawn outside the part that opens it, and
follows the page.

**Strength still belongs to each part.** A part chooses `type-strong` or `type-normal` where it differs
from its role. The setting says only what "strong" looks like, so this is not the page-wide weight
switch that [DESIGN.md §6](../../../../DESIGN.md) rejects.

**Capitals are part of a role**, and three have them ([DESIGN.md §1](../../../../DESIGN.md)): `heading-1` and `status`
always, and `group` in the `dense` set only. So a component never decides, and a page decides once.

## Consequences

- Text in a control takes its font and strength from a role and its size from the control scale
  ([ADR 0011](./0011-one-control-height-scale.md)), so a form is made smaller with `data-control-size`, not a type set.
- **Change a label's size or line height on the whole row of fields**, or one control sits off the line.
- **`page` and `dense` name every size**, so a set inside an element overrides what you changed on that element. Put the two
  on the same one.
- `pnpm check:type` refuses a raw font, size or weight in a component. One that has to stay is listed in
  `type-exceptions.json` with the reason. A consumer gets the same rules with `ds-lint --roles-only`.

## Alternatives considered

- **Name sizes only** (`text-caption`). It is what we have. It fixes a number and leaves the font,
  weight and capitals to each component.
- **A role for each component** (`button-label`, `table-cell`). Swapping one idea would be an edit in
  every one of them.
- **React context.** A server component cannot read it, and it does not reach a consumer's own markup.
