# Composition

Every part is tested by itself and in stories somebody wrote. What goes wrong between parts shows up
in layouts nobody wrote yet. `pnpm test:compose` makes those layouts, measures them, and tries the
rules for putting parts together.

## The walk

A walk starts from an empty column and makes one random edit at a time: add a part, wrap one, remove
one, set a prop, or change the width it is in. Every edit is drawn from a seed, so **a seed is a walk**
and a run repeats exactly. After every edit the scene is drawn in a real browser and measured. A
finding that was not there one edit ago was brought by that edit.

What it may draw is `tests/composition/vocabulary.ts`. It is permissive on purpose: a combination a
rule forbids has to be reachable, or nothing would show that the rule is needed.

What it measures is in `checks.ts`. Some are checks this repository already had (the layout
invariants, the control rows of ADR 0011 and 0012). The rest ask what a written story cannot: does
anything else move when this part starts to wait, fails, or gets a longer value.

A finding is then **shrunk**: parts and props are taken away for as long as it is still there. What is
left is the cause, such as `inline > [metadata]`.

```bash
pnpm test:compose                  # 60 walks; the page is temp/composition/index.html
pnpm test:compose --seed 17        # one walk, edit by edit
pnpm test:compose --from 5000      # layouts nobody has looked at
pnpm test:compose --rules          # try the rules
pnpm test:compose --room           # the least width each part can be given
```

## A rule is something to try

A rule in `tests/composition/rules.ts` is not a sentence. It is a sentence, a function that finds where
a scene breaks it, and the smallest repair. So it can be tried: take scenes that break it, on seeds it
was not written from, repair only that, and measure again. Every other rule is kept before and after.

| Verdict | It means | So |
|---|---|---|
| `holds` | Half or more of what breaks it is a defect, and the repair ends four in five | It may be enforced |
| `default` | Breaking it is often harmless, but the repair works and brings little that is new | It may be enforced |
| `weak` | The repair does not reliably end the defect, or brings others | Written down at most. Look for a second cause, or fix the component |
| `idle` | Almost nothing that breaks it is a defect | Retire it |
| `untried` | Too few scenes break it to say | Give it a `begin` |

**The measure is strict.** A place counts as repaired only when nothing of that kind is left there, so a
row with two causes of misalignment counts against a rule that ends one of them. That is why the rules
of ADR 0012 come to `weak`: each is needed, and none is enough. An ADR is a decision, so a verdict does not
undo it.

What each came to is pinned in `tests/composition/verdicts.json`, with the counts.

## What enforces a rule

Take the first that can be done.

1. **Make it impossible.** A component or a primitive that cannot be put together wrongly needs no
   rule. `guard: 'design'` marks the rules waiting for that.
2. **Lint it.** `design-system/composition` reads JSX as a scene and runs the same function the browser
   trial ran. There is no second copy to drift. It says nothing about what it cannot read: a spread, a
   prop worked out at run time, a component of your own.
3. **Warn while developing**, for what only a run can tell. `Button` in a field row does this.
4. **Write it down**, `guard: 'judgement'`, when it is true more often than not.

`src/composition.test.ts` holds a guard to its verdict: a rule that is linted has to have earned it, or
have an ADR behind it.

## How it stays true

- **Every exported component is accounted for** in `tests/composition/enrolment.ts`: drawn, left out with
  a reason, or not yet. A new component fails the unit tests until somebody decides. `NOT_YET` only gets
  shorter.
- **A known defect is pinned as its smallest scene**, in `known.json`, and not as a seed, because a seed
  is another walk as soon as a part joins the vocabulary. `open` is there today. When it is fixed `--check`
  says so, `--pin` turns it to `held`, and from then on its return is a failure.
- **`--check` fails on anything that is not pinned**, over the same 60 walks. New seeds are for looking,
  not for a gate: they find something new for reasons that have nothing to do with the change in hand.
- **When a component changes, try the rules again.** A rule that turns `idle` has had its cause fixed, and
  goes. Then there is one thing fewer to know.
- **After changing a rule, use seeds it has not seen** (`--from`), or it is graded on its own homework.

To add a rule: find it in a run, write `breaks` and `repair`, `--rules --pin`, and give it the guard its
verdict allows. The rules people follow are in [`DESIGN.md`](../../../DESIGN.md) §6 and §10. One joins them when
the owner says so.
