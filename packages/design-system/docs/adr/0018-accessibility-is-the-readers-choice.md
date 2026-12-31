---
status: accepted
---

# Accessibility is strong, and it is the reader's choice

Amends [`0004`](./0004-two-axes-level-and-medium.md), which says a token varies by Level or by Medium.

## Context

The code colours were once toned down so that one set would serve every reader. That set served
nobody well: it lost the hues that made code pleasant to read, and two of its colours were still the same
to a reader who cannot see red. Red-green is also not the only kind of colour blindness. A
set solved for red-green, blue-yellow and full colour vision together is worse for each than a set
solved for one.

## Decision

**The standard design is drawn for how it reads and feels. A reader who needs something else
chooses it in the page's settings, and each choice is designed and measured like a theme.**

| Setting | Choices | What it changes |
|---|---|---|
| Colours | Standard, Red-green, Blue-yellow, No colour | code, diffs, and dashes on chart lines |
| Contrast | System, Standard, High | every surface is pure white or black, and lines are the ink |
| Motion | System, Full, Reduced | what `motion-reduce:` already answers, and motion drawn by a script |
| Text | Standard, Large, Larger | the size of every text, by the same 2 or 4 pixels |
| Density | Auto, Compact, Standard, Roomy | the space in controls, table rows, and the gaps between controls |
| Targets | Standard, Large | buttons, fields, menu items and links outside a sentence take a press across at least 44px |

1. **By default nothing is on.** A setting is a `data-a11y-*` attribute on the document, present
   only while it is chosen. The one thing followed without asking is the system's own request for
   less motion or more contrast, because there the reader has already asked. Density is the one
   setting whose `system` is a guess: a touch screen is roomy, because a finger needs the space. A
   site that knows better gives `A11yProvider` a density.
2. **Some things are never a setting.** Text meets the contrast floor, everything works from a
   keyboard and a screen reader, and colour is never the only sign of a state. A colour set is
   never the reason a page passes WCAG 1.4.1.
3. **A setting overrides the active Level; it is not a Level.** There is no
   `slate-high-contrast`. Inks are named by Hue in `READER_COLORS`. Where no Hue serves that
   reader, `syntaxInk` gives an exact colour. When
   a standard colour and a set pull apart, the set changes and the standard does not.
4. **With no colour, weight and slant do it.** Keywords are bold and types italic. No choice of hue
   can help that reader.
5. **`check:contrast` splits gating between default Levels and Accessibility Mode.** Default Levels
   (`slate` and `sketch`) gate on WCAG 2.1 relative luminance floors and report APCA `Lc` and text
   hierarchy alongside for visibility without gating them, so the standard design is not distorted
   by extra perceptual constraints. Accessibility Mode — every combination of `Contrast: High` and
   the reader colour sets — is the strictly gated perceptual contract: it gates WCAG floors,
   simulated colour-vision separation (`auditReaderColors`), text-hierarchy monotonicity
   (`primary >= secondary >= muted` in APCA `|Lc|`), and perceptual APCA `|Lc|` floors
   (`READER_APCA_FLOOR`).
6. **High contrast is one ground and one ink.** Lines hold the layout, so a state that only a
   surface showed is outlined. Dividers stay quieter than outlines. Diff tints and filled statuses
   stay, because they carry meaning.
7. **The settings are offered wherever there is an `A11yProvider`.** `AppShell` and `DocsHeader`
   show them with nothing to pass. Elsewhere, place an `A11yMenu`, or a `DisplayPanel` with a button of
   your own. A page offers them once, so an `AppShell` under a `DocsHeader` takes `accessibility={false}`.
   They are a popover, and on a phone a dialog. Closing it after a change offers to undo it for ten
   seconds: the one toast with an action that goes by itself, because the settings are still there.
8. **The theme is chosen in the same place, first.** A reader looks for one place that changes how
   the page looks, not two. It stays a Level and `ThemeProvider` still keeps it, so going back to
   standard leaves it alone. With no `A11yProvider`, `DocsHeader` keeps its menu of themes.

9. **A large target is the control scale raised, not a second design.** Every step under 44px is
   raised to it, so a control follows whatever its size. A checkbox, switch or slider looks the same
   and takes the press from the 44px around it. A control off the scale says its own with
   `large-targets:`. The a11y suite measures every asserted component story with the setting on. A
   link or an `InlineAction` in a line of text keeps the size of its line, as WCAG 2.5.5 allows. The
   default stays 24px or more, WCAG 2.5.8, so a dense screen stays dense for everybody else.
10. **Density moves the control scale by one step.** At Roomy each step has the height and gap of
   the one above, and is no wider, because a phone has no width to give. At Compact it has the height,
   inset and gap of the one below. It keeps its own type size. So a control follows
   whatever its size, and what was larger is never the smaller. What a script lays out asks
   `useReaderDensity`. A component's `density` prop is the author's, and the reader's moves it.
11. **Text and density can be a page's own.** They are the two settings that are about the work and not only
   the reader: a long table wants to be compact on a screen where a form does not, and an article wants
   larger text than the list that led to it. "Text and density only on this page" keeps both for that
   address, and they go before the site's. The others are the reader's
   everywhere. A choice reaches the site's other open tabs and frames at once.

12. **Larger text adds the same to every size, and nothing to the space.** One variable,
   `--ds-text-boost`, is in every size of text, and a control's line and icon. It adds 2px or 4px, not a
   percentage: small text is what is hard to read, and it grows by a third where a title grows by a
   twelfth, so a title still fits a phone. The spacing and the control heights stay, and hold the
   largest text even at Compact, so any size of text goes with any density. A browser's zoom is still there for
   somebody who wants everything larger. A chart is drawn larger as a whole, in the space it had
   (`useChartZoom`), so its labels keep their room. What a script lays out asks `useReaderTextBoost`.
13. **Two or three quick options, and a page for the rest.** The theme, the text and the density are what
   readers change while they work. A site with `DisplaySettings` at an address of its own gives it to
   `A11yProvider` as `settingsHref`, and its panels then hold those three, whatever else is changed from
   standard, and a link. What was changed stays in view because it is what a reader comes back to undo. A site
   with no such page keeps every setting in the panel. The page is also the only place that lists the pages with
   settings of their own.
14. **A page can start at a density, and the reader still decides.** A board is read a screenful at a time, so
   its author can have it open at Compact: `pageDensity`, by path, on `A11yProvider` and in
   `getA11yInitScript`. It stands in for the site's `density` on that page, except on a touch
   screen, where the room is for a finger and not for the work. The order is the reader's choice for the page, the reader's choice for the site, the page's start, the
   site's, and then the device's. It is a table and not a prop of the page because the first paint needs it
   before any component has run. Text has no such start: how large it should be is only the reader's to say.

## Consequences

- There is no setting for links, because links in running text are always underlined.
- Statuses do not change with the colour setting, because each has a word and a shape.
- Choices are kept on the device. `A11yProvider` takes a `storage` to keep them with an account.
- The sets are measured against simulations. They need trying by readers with each kind of colour
  blindness before 1.0.
