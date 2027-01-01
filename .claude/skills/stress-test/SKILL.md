---
name: stress-test
description: Hunt for bugs and weak code across the whole design system before a release, or after a large reshape. Use when the user asks for a stress test, a bug hunt, a pre-release check or a hard look at the code. Not for checking one small change.
---

# Stress test

Try to break it. CI says the known things still hold; this looks for what nobody has thought of. It is a hunt, not a
gate: nothing here blocks a merge, and a clean run only means "nothing found in this long".

Pick three or four rows that suit what changed since the last release. Do not run them all. Commands are for
`packages/design-system`. Read a tool's own help for its options.

## Find bugs

| Ask | Technique | Reach for |
|---|---|---|
| Would the tests notice? | Plant bugs by hand in the riskiest files, and count how many go unseen. Then mutation testing there | `pnpm test:mutation --mutate <file>` |
| Does any order of actions break it? | Property and model-based tests, at many more runs | `FC_NUM_RUNS=1000 pnpm test model.test --testTimeout=600000`, fast-check |
| What does random use do? | An explorer in a real browser | `pnpm test:explore --seconds 120` (Bombadil) |
| What do random layouts do? | Put components in each other, in narrow boxes | `pnpm test:edges`, and `pnpm test:compose` where it exists |
| Is the answer right? | Compare with another implementation: a second library, `Intl`, the browser, a slow and obvious version | a differential test with fast-check |
| Does it leak? | Shuffle the test files. Mount and unmount a hundred times and compare heaps | `pnpm test:leaks`, memlab |
| Is it only right in Chromium? | The same interactions elsewhere | Playwright's WebKit and Firefox; a real phone |
| Does it work for everyone? | Keyboard only, 200% zoom, 320px, forced colours, reduced motion, a screen reader | `pnpm test:a11y`, Playwright `emulateMedia`, a person |
| What does awful data do? | None, one, 10,000. Long words, right-to-left, emoji, `NaN`, negatives, clock changes | stories, `fc.string({ unit: 'grapheme' })` |
| What does a bad day do? | Slow processor, slow fonts, offline, a request that never ends, two tabs | Chrome DevTools Protocol throttling, Playwright `route` |
| Does it survive React? | `StrictMode`, hydration, unmounting halfway, props changed mid-gesture | `src/conformance`, React Profiler, react-scan |

## Be a consumer

- Pack it and install the tarball in a real app: rig, hearth or the blog, and an empty Vite and Next app.
- Get it wrong on purpose: an old name, no Tailwind, a missing stylesheet. The error should say what to do.
- Check the package: `publint`, `@arethetypeswrong/cli` (ignore the stylesheet and terminal entries, which are not modules).
- Build one screen nobody has built, from the documentation alone. Write down each time you had to read the source.

## Find weak code

| Ask | Reach for |
|---|---|
| Where will the next bug be? | Files that are both large and often changed: `git log --since`, `wc -l` |
| What is dead, or said twice? | `pnpm knip`, `jscpd` |
| Where does it break its own rules? | `node dist/cli/dsLint.js src/components` |
| What mixes state, calculation and markup? | Read the largest files. Move the logic to plain functions, then test those hard |
| What did we stop seeing? | A fresh agent with the code and no opinion of yours; `/code-review`, `/simplify`, `react-best-practices` |

## Working rules

1. **Reproduce it or drop it.** A finding has the shortest steps that show it. The rest are guesses, and say so.
2. **Doubt the tool first.** Random tools raise false alarms. Try it again by hand, at a person's speed.
3. **Failing test, then fix.** One small fix at a time, and look for the same mistake elsewhere.
4. **Keep the test, not the tool.** Do not add a CI job because something was found once.
5. **Stop** when two different techniques in a row find nothing worth fixing.

## Report

The worst first: what breaks, for whom, how to see it, and fixed or not. Then what was not tried, and one line on
whether you would release it.
