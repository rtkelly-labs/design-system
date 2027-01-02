<!-- BEGIN:storybook-skills -->
<!-- Storybook updates this section on upgrade. Remove both markers to keep your own edits. -->

## Storybook

For every change to how the UI looks (you create, change, or delete a component, story, style, theme, or design token), follow these steps in order. First invoke the Storybook skills of steps 1 and 2, before you edit any file. Then follow each skill at its step.

1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"

<!-- END:storybook-skills -->

## Code explains itself

Applies to everything in this repository.

**Reach for a name before a comment.** Write small functions that take values and return one, and build the larger ones
by calling them in order, so that the larger one reads as the explanation. When a step seems to need a comment, give the
step or the value a name instead, and then see whether anything is left to say.

```ts
// Not this
// Only the readings in range, and the latest for each host.
const latest = new Map();
for (const r of readings) if (r.time >= from && r.time <= to) latest.set(r.host, r);

// This
const latest = latestByHost(readings.filter(isWithin(range)));
```

- **Split where there is a good name**, and not to make functions short. One called `handlePart2`, or one that says no more
  than its single line, is worse than the code it replaced.
- **Comment what the code cannot show**: a browser's fault, a limit set somewhere else, something that looks like a mistake
  and is not. One sentence, beside the line.
- **A reason that needs a paragraph is a decision**, and belongs in a decision record. What was tried, measured or there
  before belongs in the pull request.
- **JSDoc is for whoever calls it.** Storybook and editors print it for components, props, stories and exports, so it says
  what the thing is for and when to use it, and never how it works inside.
- **Long comments in the code around you are not the example to follow.** When you change a function that needs them, make
  it clear without them in the same change, and leave the rest of the file alone.
