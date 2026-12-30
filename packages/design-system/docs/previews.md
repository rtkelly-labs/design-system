# Component previews

**Parent:** [`AGENTS.md`](../AGENTS.md)

Every component has a preview file beside it: `Badge.preview.ts` for `Badge.tsx`. It holds what a reader of the catalogue
needs and the component's code cannot say: one sentence on what it is for, and a small drawing of it. The documentation
site's list of components is made of them, and its index shows the drawing of the one you point at.

```ts
import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '3f1c0a9be27d',
  entries: {
    Badge: {
      summary: 'A state, a count or a category in a word or two.',
      drawing: {
        box: boxes([24, 28, 56, 22]),
        accent: `${boxes([24, 28, 56, 22])}M35 39H69`,
      },
    },
  },
};
```

It is data, so it is a `.ts` file, and Node reads it without a build. Nothing in the package's entry point reaches it, so
it is not published.

## What goes in one

- **`entries`** is keyed by the name the catalogue shows, the last part of the story's title. A file whose stories have
  several pages has several entries: `StatusPage.preview.ts` has the 404 and the 500 page too.
- **`summary`** is one sentence of plain words, at most 120 characters. Say what it is or when to reach for it. How it is
  built belongs in the component's JSDoc.
- **`drawing`** is SVG path data on a 104 by 78 grid, one string for each kind of mark (`src/lib/preview.ts` lists them).
  Draw the shape that tells this component from its neighbours, in a few strokes. It is not a render.
- A docs figure spreads `FIGURE` from `FigureFrame.preview.ts`, so the frame is drawn in one place.

A page about no single component, such as `Icons`, has its preview beside its story file.

## When the component changes

`reviewed` is a fingerprint of the component's code, without its comments and formatting. When the code changes,
`pnpm check:previews` fails and names the preview:

1. Read what changed. The message gives the `git diff`.
2. Read the summary and look at the drawing (`pnpm site`, then Docs, Components, or larger in the index). Correct what is now wrong.
3. Run `pnpm previews:reviewed Badge`.

Most changes need only the last step. There is no option to mark everything reviewed, because nobody has looked at
everything. Two branches that change one component conflict on its `reviewed` line: take either side and run step 3 again.

A new component needs the file from its first commit. Copy a neighbour's, leave `reviewed: ''`, and run step 3. A
component with no page of its own is listed in `EXEMPT` in `scripts/check-previews.mjs`, with the reason.
