# The strict Tailwind entrypoint

For an application that wants Tailwind's own colours, fonts, corners and shadows to do nothing, so
that only this system's names draw anything.

Replace the normal theme import with:

```css
@import "tailwindcss";
@import "@rtkelly-labs/design-system/theme.strict.css";
```

Use one theme entrypoint. Import the strict theme after Tailwind, and avoid
reintroducing default namespaces in later theme imports. `tokens:build` emits
both files with the same renderer, and `tokens:check` checks both. `styles.css`
bundles the regular `theme.css`, so a strict consumer composes
`theme.strict.css` with `prose.css` and the font imports rather than importing
`styles.css`. The regular entrypoint is unchanged.

| Surface | Strict behaviour | Migration constraint |
| --- | --- | --- |
| Colours | Reset `--color-*`, restore system aliases | `bg-slate-*`, `text-indigo-*`, etc. emit no rules — and neither do Tailwind's raw `bg-black`, `bg-white` and `text-white`, which the reset removes with the rest of the palette. Use `bg-fixed-black`, `bg-fixed-white`, `bg-surface-base` or `text-content-inverse` instead. System `palette-*` remains available; role-only enforcement still needs lint. |
| Font families | Reset `--font-*`, restore the system families | `font-serif` emits no rule, so `ColophonCard`'s faint mark is drawn in the text face. `font-sans` is intentionally retained: it already means the system text face and AppShell uses it. Removing that name requires migrating components first. |
| Radii | Reset `--radius-*`, restore generated zero-radius aliases | `rounded-lg` is already a system alias for zero. Static utilities such as `rounded-full` survive namespace resets. |
| Shadows | Reset `--shadow-*`, `--inset-shadow-*`, `--drop-shadow-*`, `--text-shadow-*`; restore system shadows | Default blurred shadows disappear, including the `text-shadow-*` family Tailwind added after this entrypoint's first draft. System hard shadows remain; this does not enforce layout hierarchy. |
| Spacing | Retain defaults | Tailwind's scalar `--spacing` generates arbitrary numeric multiples, including fractional steps. Removing only `--spacing-*` does not disable that mechanism. Removing `--spacing` also removes the numeric padding, gap and size classes shipped components use. |
| Type sizes | Retain defaults plus named system steps | Resetting `--text-*` removes `text-xs`, `text-sm`, etc., used throughout components. Migrate those to `text-caption`, `text-body`, etc., before narrowing. |
| Weights / leading / tracking | Retain defaults | Components use weights and leading/tracking outside the named Medium tokens. Audit and migrate separately. |

This is a utility-generation boundary, not a security boundary. Raw CSS, inline
styles, arbitrary values/properties, static utilities (`rounded-full`), opacity
modifiers and later namespace declarations can still bypass it. Missing utilities
are silently omitted by Tailwind; compiler tests prove the omission, but lint is
needed for an actionable authoring error. Strict mode does not load font files:
consumers still need the documented font setup.
