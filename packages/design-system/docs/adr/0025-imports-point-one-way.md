---
status: proposed
---

# Imports point one way, and a folder says what is in it

## Context

Which file may import which was a habit. It was mostly kept, and the places it was not were found by reading. They cost
the same thing each time: a part that should stand alone brings another with it. A helper in `lib` that names a chart can
only be used by somebody who has the chart. A general component that draws one made for code review gives every consumer
the code review.

A pull request does not show this. The line it adds is an ordinary import, and what makes it wrong is the two folders it
joins.

## Decision

**Each folder is a layer, and a file imports from its own layer or one below it.**

| Layer | Holds | May use |
|---|---|---|
| `theme` | the values everything is drawn from | nothing but the types in `lib/theme` |
| `messages` | the words | `theme` |
| `lib` | arithmetic that knows no component and no hook | `theme`, `messages` |
| `icons` | drawings | `lib` |
| `hooks` | behaviour with no look of its own | `lib`, `theme`, `messages` |
| `components` | what everything else is made of | all of the above |
| `components/<domain>` | components for one kind of page: docs, review, code, blog, slides, marketing | all of the above, and not another domain |
| `components/saas`, `components/experiments` | whole pages | any domain |

1. **Something two domains need is general.** It moves up to `components`. One domain never imports from another.
2. **Something a lower layer needs from a higher one is in the wrong place.** Usually it is a type or a function with no
   drawing in it, and it moves down. The higher file can export it again, so nothing changes for a consumer.
3. **A type counts.** It costs nothing at run time and still says which file has to know about which.
4. **No cycles.** Two files that import each other are one file in two halves.
5. **A file is what its name says.** A file in `hooks` exports the hook it is named for, `Button.tsx` exports `Button`,
   and nothing in `lib` draws.
6. **Tests and previews may import anything**, because they describe a component from outside it. Stories, slots and
   conformance are not shipped, and nothing shipped imports them.
7. **`pnpm check:layers` and `src/architecture.test.ts` hold this.** What already broke a rule is listed with what would
   end it. The list cannot grow unseen, and a line that is no longer true fails.

## Consequences

- An exception is a line in a diff, with a reason, which a reviewer can disagree with.
- The layers say nothing about what is public. A component in the right folder can still have a prop that gives away how
  it is built, and that is for a reviewer.
- A new domain folder is a change to `.dependency-cruiser.mjs`.
