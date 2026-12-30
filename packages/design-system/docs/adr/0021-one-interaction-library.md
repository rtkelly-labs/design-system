---
status: accepted
---

# There is one interaction library, and it is Base UI

## Decision

1. **`@base-ui/react` is the only library that manages focus, popups or keys.** Two in one tree are worse than either: each
   assumes it owns the page's focus. That excludes Radix and anything built on it, such as `cmdk`. A component that Base UI
   does not cover is written here.
2. **It was chosen over Radix for its maintenance, not its API.** Churn can be contained by wrapping it. A stalled library
   cannot.
3. **It is an implementation detail.** It is never re-exported, and its types stay out of ours.
4. **Other systems are read for behaviour and never copied.** shadcn's source is written for another library and another
   look.
5. **Libraries that only compute are not covered by this**: table state, virtual lists, chart geometry
   ([0005](./0005-chart-rendering-engines.md)).
