import { getA11yInitScript, getThemeInitScript } from '@rtkelly-labs/design-system';

/** The theme and accessibility flash guard runs before first paint, rendered on the server. */
export function ThemeInitScript() {
  return (
    <script
      // Same default as the ThemeProvider in `Providers`, or the first paint
      // and the markup disagree.
      dangerouslySetInnerHTML={{ __html: getThemeInitScript({ defaultLevel: 'midnight' }) + getA11yInitScript() }}
    />
  );
}
