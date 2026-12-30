---
status: accepted
---

# Hues are declared below Roles, not derived from them

A colour is addressed by its job, `accent.primary`, and not its appearance. But some outputs have no notion of jobs: a
terminal has sixteen positions named by colour.

## Decision

**A Hue vocabulary sits underneath the Roles.** Each Level's `palette` holds the literal colours, and `accent`, `intent`
and `syntax` name its entries. Components address only Roles. A Hue in component code is a defect, and a check reports
it.

## Why not

- **Roles only.** Terminals and much of an editor theme could not be made at all.
- **Hues only.** A new theme would be a find-and-replace instead of a token change.
- **Both, declared separately.** The two drift, and nothing can notice.
- **Hues worked out from Roles.** "Which of the sixteen is this hex?" is a guess: ambiguous when two Roles share a value,
  and lossy when none is near. Hue to Role is a lookup; Role to Hue is not.

## Consequences

- A map from Hues to a target's slots belongs to the script that emits the target, never to a Level, so adding a target
  cannot change a colour.
- Emitted slots are checked against a committed fixture, because a wrong map produces a confident, wrong theme.
