---
status: proposed
---

# A page declares its chrome

The numbering skips 0010–0012, which are taken by open pull requests.

## Context

`AppShell` gives an application a permanent sidebar and a permanent topbar. For a tool used for one
page at a time that is two bands of navigation around the work, on every page, all day. The first
consumer to say so, rig, wanted neither: content first, and one way to get to everything else.

Two layouts do that, and both were prototyped on rig's sixteen pages: a single icon floating in the
top left corner, and a single bar across the top holding the same icon. Neither was right for every
page. A reading page does not want a bar, because the bar has nothing in it but the title the reader
just clicked. A page with rows ticked and a button that acts on them does, because the button has to
be there when the rows are three screens down.

An application-wide setting would get half the pages wrong whichever way it was set.

## Decision

**`IndexShell` has no setting for its chrome. Each `ShellPage` decides, by whether it has something
to keep on screen.**

1. **No `context`: the icon alone.** It floats in a margin the page leaves for it, so nothing scrolls
   beneath it, and the title and actions scroll away with the page.
2. **`context`: a bar**, holding the title, that context and the page's actions.
3. **Below desktop width, always the bar.** There is no margin to float in.
4. **The control never moves.** It has one position and one size in all three, so moving between
   pages that differ changes only the frame around it.
5. **The index opens one way.** The page slides aside and stays in view, one press away. It is a
   disclosure over `inert` content, not a dialog, and it does the same thing whichever chrome the
   page has.
6. **Colour is place.** Each group of destinations has one of the three accents, and the corner
   wears the current group's. Its mark is the index drawn small, a long bar over two short
   ones, and the long one takes that colour. The cell round it is the same size, in the same spot, on
   every page. In the index the accent underlines the group's name, as wide as the
   word, and a hairline carries on across the column. Intents are kept for what needs acting on, as filled notes in the index.
7. **The index presents every entry one way.** Entries carry facts: an icon, a description, a note.
   The shell's `show` picks which of them appear, or `renderDetail` draws one thing of the
   application's own, and either applies to the whole index. An entry cannot bring its own markup.
8. **A section is stepped into.** An item with pages of its own, or an `overview`, opens a landing
   page in the index's place. The shell draws the frame: the way back, the title, the pages. The
   `overview` is the application's, and is given the group's accent. Sections go as deep as they need to and are never folded out in
   place, which moves the list under the reader. What needs acting on inside a section shows on it from
   outside. The data decides the form of the index, with no setting for it and no count that flips it:
   `groups` in a section list its parts with the pages of one beside them, and a `preview` shows what an
   entry looks like beside the list.
9. **The footer is for the application, the index for its pages.** Theme, density and who is signed
   in are not places. The application gives them once, as `settings` and `facts`, and the shell shows
   them to suit the hand: a status bar with a mouse on a wide screen, and one control in the bottom
   left for touch and narrow screens, where a bar's targets are too small. The test is the pointer and
   not only the width, because a tablet is as wide as a desktop. How dense a product should be depends
   on who uses it, so `footer="corner"` drops the bar everywhere.
10. **A page adds to the index from inside itself.** `groups` is the application's and is given once, so
   a page or a feature that wanted to be in the index had to be known at the top. A `ShellPanel`,
   rendered anywhere in a page, puts that page's links, actions and content first in the index while it
   is mounted. The shell draws the heading and entries and searches them, so rule 7 holds. Content is
   free, as an `overview` is.
11. **Printing with the index closed prints the page alone**, at its full length.

A page gives `context` because of what the page is, not what state it is in: a bar that appears when
the first row is ticked moves every row under the pointer.

`AppShell` stays, for an application whose navigation should always be visible.

## Consequences

- A page cannot ask for a bar with nothing in it, and there is no prop to argue about in review. The
  question is what must stay on screen.
- The icon costs a flowing page a 56px left margin at desktop width. A page that fills the window
  pays nothing: its title row leaves the corner, and nothing else passes there.
- Navigation is one press or one shortcut further away than a sidebar. That is the trade, and the
  reason `AppShell` is kept.
- There are three accents, so a fourth group repeats the first's. The colour narrows down where you
  are; the title and `aria-current` say it.
- Whether a destination needs attention is not visible until the index is open. An application that
  must interrupt uses `Toast`, or puts it on the page.

## Alternatives considered

- **`chrome="bar" | "icon"` on the shell.** Prototyped first. Wrong for some pages either way.
- **The same prop on the page.** It allows an empty bar, and context with nowhere to go. Deriving it
  from `context` allows neither.
- **Slots on the shell for a page to fill** (`panelTop`, `panelBottom`). The application would have to
  pass each page's content through itself, which is the coupling a page needs to lose.
- **Two ways of opening**, the page dropping under a bar and sliding beside an icon. Prototyped too.
  Once pages differ within one application, the same press would do two things.
- **A popup menu from the icon.** It covers the work it was opened from, and has no room to say what
  is waiting where.
- **Sections that fold out in place, or that always list their pages.** Prototyped beside stepping
  in. Folding moves the list under the reader, listing crowds it, and neither leaves room for
  anything but links.
