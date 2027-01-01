# Testing

What each kind of check is for, and the rules that keep its answer worth reading.

| Question | Where it is answered |
|---|---|
| Does the logic give the right answer? | unit tests, `src/**/*.test.ts(x)`, in Vitest |
| Can a caller compose with any component? | `src/conformance/`, once for every export |
| Does it hold in orders nobody thought of? | `*.model.test.tsx` |
| Does it work for every reader? | `pnpm check:contrast` for colour, `pnpm test:a11y` for the rest |
| Do parts go together in layouts nobody wrote? | `pnpm test:compose` |
| Is an app stopped when it leaves the system? | `apps/samples/harness/mistakes.ts` |
| Is anything lined up, framed or layered wrongly? | `pnpm test:visual`, `pnpm test:edges`, in the pinned image |
| What does this change look like? | the evidence comment on the pull request, for a person to judge |

**Something with a right answer is checked by arithmetic or text, never by a picture.** Pictures are for judgement and
gate nothing ([ADR 0009](./adr/0009-no-golden-images.md)).

## Unit tests

- **Unit tests end in `.test`, browser tests in `.spec`.** The extension alone decides which runner collects a file.
- **Assert what a user can observe**: the DOM, ARIA state, callbacks. Not markup, and not class strings. Where a value
  is set at runtime, read the custom property: the class is the same whether it works or not.
- **Do not repeat conformance.** Refs, extra props, `className`, `style`, `StrictMode` and hydration are tested for
  every export already. A component's own file is for what only it does.
- **Files share one environment.** `src/test-setup.ts` cleans up after every test. If one fails in the suite and passes
  alone, run `pnpm test:leaks`.
- **A model never imports its answer from the module it tests**, or it agrees with any bug there. And break the component
  to test the model: one that passes the first time may be looking at nothing.
- **Send the events a browser sends.** Base UI reads an `input` event with no `inputType` as autofill, and a `mousedown`
  with no `pointerdown` as the keyboard's.
- **The types a consumer gets are tested from the build**, with `pnpm test:types`, because the bundler rewrites them on the
  way out. Keep it to promises a consumer leans on.

Mutation testing (`pnpm test:mutation`, and `pnpm test:mutation:logic` for pure modules with string literals mutated)
and random exploration (`pnpm test:explore`) are instruments, not gates. They run on a pull request that asks by label.
Read what survived, not the score, and expect some of it not to matter.

## What the nightly exploration finds

`exploration.yml` uses every component at random each night: in both directions and themes, at phone width and narrower,
and with larger text, high contrast and large targets. Each of those gets a different story of the component, and the next
night the next one. What it asks is about states and transitions, not whether the data shown is right. It also runs the
layout walk and a long property campaign beside it. It blocks nothing. The run's summary holds the report: for each
finding, the rule, the component and its file, what the page was like, the steps, and the command that explores it again.

- **A finding is explored again.** One that comes back gets an issue labelled `exploration`, up to a limit each night.
  One met once is in the report only.
- **Fixed: close the issue as completed.** If the finding is met again, the issue is reopened. First write the steps as an
  ordinary test, because a random run may not meet it again for weeks.
- **On purpose: close it as not planned**, and it is not reopened. The walk still ends there, so to explore past it add it
  to `tests/exploration/known.json` with the reason.
- **A new rule is tried against a planted fault.** The walk never stops pressing keys, and a rule that waits for the page
  to settle can be put right by the next key. `settled.ts` is what keeps the walk still.

## Rules for putting parts together

`pnpm test:compose` builds a layout one random edit at a time and measures it after each. A seed is a walk, so a run
repeats exactly. It is an instrument, not a gate.

**A composition rule is tried before it is written.** In `tests/composition/rules.ts` a rule is a sentence, a function that
finds where a layout breaks it, and the smallest repair. Layouts that break it are measured, repaired in that one respect
and measured again, on seeds the rule was not written from. One that ends the defect may be enforced, and one that stops
mattering is retired. A decision record is not undone by a result here.

**Take the first of these that can be done**: make it impossible to put the parts together wrongly; lint it, with the same
function the trial ran; warn while developing; write it down. `pnpm rules` prints the rules in force, and one joins them
when the owner says so.

**A known defect is pinned as its smallest layout, not as a seed**, because a seed becomes another walk when a part is
added.

## Rules for an app

`ds-lint` holds the rules for an app ([ADR 0025](./adr/0025-what-a-consumer-may-change.md)), and the samples say whether it
does. `apps/samples/harness/mistakes.ts` lists mistakes as `held`, `open` or `fine`, and its test plants each one in every
sample page and runs the command on it.

**The rules get better one mistake at a time:**

1. **A mistake got through**, in a review, a sample or an app. Add it as `open`, as small as it will go.
2. **Take the open one that real code makes most.** Write the rule, and run it on the samples and on the apps. A finding that
   is not a mistake goes in the list as `fine` before the rule is changed.
3. **The test fails, because the mistake is found now.** Mark it `held`, with the rule.
4. **The new rule finds old mistakes in the samples.** Fix them, or list them once with `--adopt`.

An open mistake may stay open. Say why in its `why`, so the next person does not start from nothing. A rule that changes what
an app may do is a decision, and goes in the ADR first.

## Pictures that can be compared

- **Enrol one representative story for each component** in the tables in `tests/visual.spec.ts`. That puts it in
  the accessibility and edge suites and in the evidence.
- **An unstable picture is an unstable render.** Find the date, the random order or the late font. Never widen a
  tolerance or retry until it passes.
- **Check that the story rendered before looking at it.** Storybook always draws something, including "No Preview".
  `tests/story-ready.ts` does this.

### Rendering the same thing twice

For a capture, a PDF, a video or a test, three things have to be held still. The package holds the first; the caller
does the other two.

1. **The theme.** `<ThemeProvider defaultLevel="slate" scoped>`. `scoped` alone stops it reading storage and the
   system preference. Without it, the theme can change between the first frame and the second.
2. **The fonts.** `await document.fonts.ready`. Before that the fallback is drawn, and its widths differ.
3. **Movement.** `*, *::before, *::after { transition: none !important; animation: none !important }`.

A component takes `now` as a prop and never reads the clock, so the rest follows from its inputs. Pixels are
comparable on one operating system only.

For video, a chart is drawn from the frame number: `barsBetween` and `seriesBetween` give the data at a moment from 0 to 1.
Hold the axis with `valueDomain` or `yDomain`, or it grows with the data. A background takes `moment`; never capture one
that is `animated`. Lay the frame out at half its size and render it at a scale of 2, not with CSS `zoom`.
