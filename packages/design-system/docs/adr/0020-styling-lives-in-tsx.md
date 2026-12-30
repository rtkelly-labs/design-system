---
status: accepted
---

# Styling lives on the element, in TSX

## Decision

1. **Appearance is Tailwind utilities on the element it applies to.** A stylesheet holds only what an element cannot:
   variables, rules for the whole document, and other people's classes. `pnpm check:css` holds this.
2. **Variants go through `recipe`, and class names are joined with `cn`.** `recipe` stays out of the public types, so the
   library under it can be changed. The lint for dead classes reads both, and cannot see a class name built any other way.
3. **Every component and part carries a `data-slot`, and its name is public.** It names the part and not its look, because
   consumers and tests select on it.
4. **Prose is styled by `@tailwindcss/typography`.** The system does not promise to style raw HTML.
