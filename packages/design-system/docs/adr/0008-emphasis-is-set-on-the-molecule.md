---
status: proposed
---

# Bold and quiet are two drawings of a component, chosen on the molecule

Sits beside [`0004`](./0004-two-axes-level-and-medium.md) and
[`0007`](./0007-drawing-varies-by-level.md). 0004 says a token varies by Level or by Medium.
0007 says a component may change how it draws by Level and that no prop selects that drawing.
Neither says how much of a page may be drawn at full weight, and the answer so far has been
all of it.

## Context

The system's signature is a bold drawing: a 2px frame, a hard offset shadow, an upper-case
bracketed label, a filled mark. Today every component draws that way everywhere. A `DataTable`
frames each cell at 2px, every `Button` variant carries a shadow, and a page in a tool such as
rig is bold from edge to edge.

Emphasis is relative. A frame marks something only when what surrounds it is not framed, so a
page that is bold throughout has no way left to say which thing matters. The owner's review of
the `midnight` Level in December 2026 found this was a larger part of "it looks wrong" than any
single colour: on a dark ground the frame is also the brightest line on the screen.

Two earlier owner decisions already point the same way without naming a rule. D11 made labels
inside tables hairline ("we have a lot of colour already"), and D6 kept the solid accent fill
for the single current item only.

The first proposal was a per-application setting, loud for the blog and quiet for tools. The
owner rejected it: it loses the character in exactly the products that are used most, and it
cannot single anything out on a page. The decision recorded here is theirs.

## Decision

**Every atom and molecule has a quiet drawing and a bold drawing. Quiet is the default on every
product surface. Which one applies is chosen on the molecule, and the atoms inside inherit it.**

| | |
|---|---|
| Where it is set | On a molecule, as one property (working name `emphasis`, values `quiet` and `bold`). It reaches the atoms inside by inheritance, the way a Level reaches them from an ancestor. |
| Where it is not set | Not on an atom in isolation, and not on the application. An atom has no context of its own and cannot know how important it is. |
| What bold draws | The 2px frame in `border.strong`, the hard offset shadow, the filled mark. |
| What quiet draws | A 1px edge or none, no shadow, an outlined or tinted mark. Same box, same type, same behaviour. |
| What starts bold | The one primary action on a page; warning and danger, which always share one treatment; the one surface that needs attention. Everything else starts quiet. |
| The budget | Bold is counted per page in molecules. A page with more than a few has spent it. |

Emphasis changes the drawing only. It does not change geometry, time or behaviour, the same
boundary 0007 draws for Level. A quiet button and a bold button occupy the same box.

This is not the drawing variant 0007 rejected. That prop would have let a consumer pick a
Level's drawing on the wrong Level. Emphasis is orthogonal to Level: both drawings exist on both
Levels, and the Level still owns how each is drawn.

## Considered options

**On each atom.** Rejected. Every button and badge becomes a separate decision, and a card can
end up with a bold button inside a quiet frame beside a quiet badge. Nothing counts.

**On the application.** Rejected by the owner, as above: all or nothing.

**Fixed by kind of element, with no property.** The list under "what starts bold" is this option
and is kept as the default. Rejected as the whole rule because a page sometimes has two
candidates of one kind and must be able to turn one down.

**A third axis in the token layer.** Rejected by 0004. Emphasis selects between drawings that
already use the existing roles. It adds no token.

## Consequences

- Each component with a bold drawing gains a quiet one, and a visual baseline for it on both
  Levels. That is most of the cost and it lands component by component.
- The component API gains one inherited property. Its name, its mechanism (a data attribute and
  a variant, like Level) and its type are settled in the PR that adds it to the first molecule.
- `DESIGN.md` gains the budget as a rule, and the edge census (`pnpm test:edges`) is the natural
  place to count bold molecules per story.
- Existing consumers see no change until a release makes quiet the default. That release is
  breaking and is the last step.
- The Storybook tiers (atoms, molecules) become load-bearing: the rule is written in terms of
  them, so a component's tier has to be recorded.
