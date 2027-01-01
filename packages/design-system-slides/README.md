# @umbound/design-system-slides

Presentations built on [`@umbound/design-system`](https://github.com/umbound/design-system): `Slide`, and the
`SlideDeck` that frames a set of them, pages through them with the keyboard and goes fullscreen.

```bash
pnpm add @umbound/design-system @umbound/design-system-slides
```

Set up the design system first, as its README says. Then add one line to the stylesheet that imports it, so that Tailwind
reads this package's classes too:

```css
@import "@umbound/design-system/styles.css";
@import "@umbound/design-system-slides/styles.css";
```

Without that line the deck is drawn as bare browser elements. It has to be an `@import` in that stylesheet: imported from
JavaScript, the file is compiled alone and does nothing.

```tsx
import { contourBackground } from '@umbound/design-system';
import { Slide, SlideDeck } from '@umbound/design-system-slides';

export function Talk() {
  return (
    <SlideDeck aspectRatio="16:9" background={contourBackground}>
      <Slide title="Overview" speakerNotes="Start with the incident.">…</Slide>
      <Slide title="Deployments" footer="Platform review">…</Slide>
    </SlideDeck>
  );
}
```

- **The keys are one table**, `SLIDE_DECK_HOTKEYS`: `←`, `→` or Space to page, `F` for fullscreen, `N` for the presenter's
  notes when a slide has them, `M` to hold a background still. Print your cheatsheet from it. A focused control keeps the
  keys it uses: Space presses a button, and arrows move a slider.
- **`chrome={false}`** takes away the control bar and every binding, for a page that owns its keyboard or has nobody in
  front of it.
- **`slide` and `onSlideChange`** drive the deck from outside: a router, a recording, a test.
- **`SlideDeck` is a client component.** `Slide` renders on the server.

ES modules only. The package has the same version as `@umbound/design-system`: install the two at one version.

MIT © Ryan Kelly
