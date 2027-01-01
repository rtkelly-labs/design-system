---
status: accepted
---

# A page can be rendered as its shape, and its shape is data

A page's words and data change far more often than its structure. A picture of the page changes with both, so it cannot
show that the structure held. An agent has the same problem: what it needs to know is which parts a page has, how many
and in what order, and nothing says so in a form it can read.

## Decision

1. **`data-render="shape"` on any ancestor draws everything inside as placeholders.** The nearest `data-render` wins.
   It is CSS and not React context, because most components render on the server, and because it then reaches a
   consumer's own markup.
2. **A component marks what holds content with `data-shape="<kind>"`**, from a closed list of kinds. A placeholder's size
   comes from its kind and never from its content. Shape mode changes what is drawn, never where.
3. **`captureShape` reads the shape back as a tree, and `formatShape` writes it as an indented outline**, which a person
   can review and an agent can write.
4. **A page archetype commits its outline beside it**, and two sets of content must produce the same one.

## Why not

- **Hide the text with a stylesheet.** A hidden forty-character title is still forty characters wide.
- **Photograph pages with fixed content.** That makes a page repeatable, not stable.

## Consequences

- The shape holds structure. What only real content breaks, such as a long name or an empty list, needs its own few
  examples, because shape mode hides exactly those.
- A placeholder's size is a contract: changing one changes every shape.
