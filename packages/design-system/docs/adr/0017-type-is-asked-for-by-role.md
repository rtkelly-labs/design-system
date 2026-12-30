---
status: proposed
---

# Type is asked for by role

Extends [ADR 0001](./0001-hues-declared-below-roles.md) from colour to type, and uses the container
pattern of [ADR 0012](./0012-the-container-owns-composition.md).

## Context

A colour is addressed by its job. Type is not: each component picks a font, a size and a weight. In
December 2026, 86 components did so with about 900 utilities, in 71 combinations of font, size, weight
and capitals. Nothing says which of those are the same idea, so they drift apart, and one decision
about type is an edit in dozens of files. Moving interface text off monospace, widening the space
between words and raising the smallest size were each made that way.

## Decision

**Two layers.**

1. **Settings**: the heading, text and code fonts, the normal and strong weights, and the space
   between words. They are custom properties, so a level, a page or a container can swap them.
2. **Roles**: `heading-1` to `heading-4`, `body`, `label`, `note`, `data`, `stat`, `code`, `status`, `group`. A component
   writes `type-label`, never a font, a size or a weight.

**A container picks the sizes.** `data-type-set="page"` is for reading and is the default; `dense` is
for screens you work in, declared on the `IndexShell` round them. The nearest declaration wins. No set has text below 13px.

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

**Strength still belongs to each part.** A part chooses `type-strong` or `type-normal` where it differs
from its role. The setting says only what "strong" looks like, so this is not the page-wide weight
switch that [DESIGN.md §6](../../../../DESIGN.md) rejects.

**Capitals are part of a role**, and three have them ([DESIGN.md §1](../../../../DESIGN.md)): `heading-1` and `status`
always, and `group` in the `dense` set only. So a component never decides, and a page decides once.

## Consequences

- The roles land first, with a plate in the compendium, and no component changes. Components move over
  in groups, each with before and after pictures where a combination merges into a role.
- When they have moved, a check refuses a raw font, size or weight in a component.
- Text inside a control, and the label on a checkbox, a radio or a switch, takes its font and strength
  from a role and its size from the control scale ([ADR 0011](./0011-one-control-height-scale.md)),
  whose sizes go with its heights: `type-body text-control`. So a form is made smaller with
  `data-control-size`, and not with a type set.
- The scale in `media.ts` (`caption` to `hero`) stays for the other mediums and for a consumer's own use.

## Alternatives considered

- **Name sizes only** (`text-caption`). It is what we have. It fixes a number and leaves the font,
  weight and capitals to each component.
- **A role for each component** (`button-label`, `table-cell`). Swapping one idea would be an edit in
  every one of them.
- **React context.** A server component cannot read it, and it does not reach a consumer's own markup.
