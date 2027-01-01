# @umbound/design-system-site-kit

A personal or marketing website and its blog, built on
[`@umbound/design-system`](https://github.com/umbound/design-system): the sections of a landing page, a post,
and the pages for when something is wrong.

```bash
pnpm add @umbound/design-system @umbound/design-system-site-kit
```

Set up the design system first, as its README says. Then add one line to the stylesheet that imports it, so that Tailwind
reads this package's classes too:

```css
@import "@umbound/design-system/styles.css";
@import "@umbound/design-system-site-kit/styles.css";
```

Without that line the sections are drawn as bare browser elements. It has to be an `@import` in that stylesheet: imported
from JavaScript, the file is compiled alone and does nothing.

```tsx
import { Button } from '@umbound/design-system';
import { CTASection, Feature, FeatureGrid, Hero } from '@umbound/design-system-site-kit';

export function Home() {
  return (
    <>
      <Hero title="Ship the thing" subtitle="One line on why." actions={<Button href="/start" variant="primary">Start</Button>} />
      <FeatureGrid title="What you get" columns={2}>
        <Feature title="Backups" accent="secondary">Written on a schedule, restored in one step.</Feature>
        <Feature title="Audit log" accent="tertiary">Who changed what, and when.</Feature>
      </FeatureGrid>
      <CTASection title="Ready when you are" actions={<Button href="/start" variant="primary">Start</Button>} />
    </>
  );
}
```

| | |
|---|---|
| `Hero` | the opening section: an eyebrow, the page's `<h1>`, a line under it, the actions and a piece of media |
| `FeatureGrid`, `Feature` | a heading over a grid of titled panels |
| `PricingGrid`, `PricingTier` | a heading over plans, each with its price, its list and an action on its floor |
| `CTASection` | the closing band with the one ask |
| `BlogPost` | a post: its title, date, reading time, tags, the body and the author's card |
| `TrackCard` | a numbered series and where the reader is in it |
| `ColophonCard` | who wrote the site, and where else to find them |
| `StatusPage`, `NotFoundPage`, `ServerErrorPage` | a whole page for a state: not found, an error, maintenance, offline, signed out |

- **The sections hold no copy.** Every heading, label and button is yours, so one component opens a product launch and a
  project site.
- **The frame of the site is in the design system**: `SiteHeader`, `SiteNav`, `MobileNav` and `SiteFooter`.
- **Links follow your router** through the design system's `LinkProvider`.
- **Every component renders on the server.**

ES modules only. The package has the same version as `@umbound/design-system`: install the two at one version.

MIT © Ryan Kelly
