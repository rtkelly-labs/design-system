# Testing

What each kind of check is for, and the rules that keep its answer worth reading.

| Question | Where it is answered |
|---|---|
| Does the logic give the right answer? | unit tests, `src/**/*.test.ts(x)`, in Vitest |
| Can a caller compose with any component? | `src/conformance/`, once for every export |
| Does it hold in orders nobody thought of? | `*.model.test.tsx` |
| Does it work for every reader? | `pnpm check:contrast` for colour, `pnpm test:a11y` for the rest |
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
- **A model never imports its answer from the module it tests**, or it agrees with any bug there.

Mutation testing (`pnpm test:mutation`) and random exploration (`pnpm test:explore`) are instruments, not gates. They
run on a pull request that asks by label. Read what survived, not the score, and expect some of it not to matter.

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
