/** Written as the bare member expression bundlers replace, as in `ButtonGroup.tsx`. */
declare const process: { env: { NODE_ENV?: string } };

let checked = false;

/**
 * In development, say so when the design system's stylesheet reached the page
 * and the utilities did not.
 *
 * Components are styled with Tailwind utilities that the consumer's build
 * generates. Without Tailwind in that build, or with this package left out of
 * its sources, the build passes and every component is drawn as a bare browser
 * element. Nothing else reports it: `tailwindcss` is an optional peer.
 *
 * `styles.css` is known by a marker of its own and `theme.css` by its tokens.
 * The marker is needed: a build without Tailwind may not resolve the imports in
 * `styles.css`, and then the tokens are missing as well.
 *
 * Silent when neither is there. That is a unit test, or a page whose stylesheet
 * has not loaded yet, and neither is a mistake.
 */
export function checkStylesheet(): void {
  if (process.env.NODE_ENV !== 'production') {
    if (checked) return;
    const root = getComputedStyle(document.documentElement);
    const arrived = ['--ds-stylesheet', '--ds-surface-base'].some((name) => root.getPropertyValue(name).trim() !== '');
    if (!arrived) return;
    checked = true;

    const probe = document.createElement('span');
    // `surface.base` is opaque on every Level, so a transparent ground means no utility.
    probe.className = 'bg-surface-base';
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    document.body.append(probe);
    const ground = getComputedStyle(probe).backgroundColor;
    probe.remove();

    if (ground === '' || ground === 'transparent' || ground === 'rgba(0, 0, 0, 0)') {
      console.error(
        '[design-system] The stylesheet is loaded, but the Tailwind utilities the components use are not, ' +
          'so components are unstyled. Add Tailwind CSS v4 to your build (`@tailwindcss/vite` or ' +
          '`@tailwindcss/postcss`) and check that it processes the file importing ' +
          '`@rtkelly-labs/design-system/styles.css` or `theme.css`.',
      );
    }
  }
}
