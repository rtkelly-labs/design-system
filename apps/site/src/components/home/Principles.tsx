import { ContrastIcon, LayersIcon, PaletteIcon, PointerIcon, SquareIcon } from '@umbound/design-system';
import { Feature, FeatureGrid } from '@umbound/design-system-site-kit';

export function Principles() {
  return (
    <FeatureGrid
      title="What holds it together"
      description="Rules the package checks in CI. None of them is a matter of taste."
      columns={3}
      align="start"
    >
      <Feature title="Zero radius" icon={<SquareIcon />} accent="primary">
        A token, not a reset. Tailwind&apos;s whole radius scale is redefined to zero, so <code>rounded-lg</code> is square in your
        markup too.
      </Feature>
      <Feature title="Roles, not hues" icon={<PaletteIcon />} accent="secondary">
        Components ask for <code>surface.raised</code> or <code>intent.danger</code>. A hue name in component code fails the build, with a
        budget of zero.
      </Feature>
      <Feature title="Two levels" icon={<LayersIcon />} accent="tertiary">
        Slate and Sketch are drawn separately. Neither is the other inverted, and both are tested on every change.
      </Feature>
      <Feature title="Contrast as arithmetic" icon={<ContrastIcon />} accent="info">
        260 role pairs, checked as numbers on every build. If the check fails, the colour is wrong, not the check.
      </Feature>
      <Feature title="One focus model" icon={<PointerIcon />} accent="success">
        Dialogs, menus, selects and tooltips all come from Base UI. No second library brings its own focus trap.
      </Feature>
    </FeatureGrid>
  );
}
