---
status: accepted
---

# Capitals are a statement or a stamp

## Context

About ninety places in the package set `uppercase`, each on its own. No document said when. Page titles,
section headings, card titles, buttons, tabs, field labels, tooltips and tags were all in capitals, so
capitals said nothing: a page could have a quiet title over eight shouting ones.

`IndexShell`'s menu was the first part set in sentence case, in the same face, and it read better. The
strong capitals are still the brand's voice, on a poster or at the head of a page. The two are not rivals
if each has its own job.

## Decision

**Text is in sentence case unless it is one of two things.**

1. **A statement: the one title of a page, large.** `PageTitle`, `PageHeader`, a report's title, a slide's,
   the `h1` of an article, `ShellPage`'s title when it is in the page. One to a page. In a bar the same
   title is small and says where you are, so it is a label and in sentence case.
2. **A stamp: a short fixed word that is recognised and not read.** A status, a tag, a column's heading, the
   small label over a group, a wordmark. Mono or tiny, and never a sentence. The headers of `Table` and
   `DataTable` are the exception: they are never strong, so they are in sentence case
   ([ADR 0010](./0010-emphasis-is-a-budget.md)).

Everything that is read, scanned or chosen is in sentence case: section headings, card and dialog titles,
buttons, tabs, links, navigation, field labels, the label of a figure, tooltips. So is anything that comes
from data, because capitals destroy a name: `media-transcoder` and `Button` are spelled one way.

Copy is written in sentence case and the component decides. `<Button>SAVE</Button>` is a mistake even
though it once looked the same.

## Consequences

- Hierarchy below the title comes from size, weight and space.
- An application that typed its button labels in capitals keeps them until it edits its copy.
- A legend is over a group of fields, so it is a stamp, which sets it apart from the field labels under it.
- `src/caps.test.ts` lists every place that uses capitals and which of the two it is. A new one fails until
  it is given a reason there.
