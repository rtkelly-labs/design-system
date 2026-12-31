import type { Meta, StoryObj } from '@storybook/react-vite';
import { Swatch, SwatchGroup } from '../components/Swatch';
import { semanticTokens } from '../lib/theme';

/**
 * The package drawing its own palette — the one drawing it definitely owns, and
 * the one it previously could not do outside a story file.
 */
const meta: Meta<typeof Swatch> = {
  title: 'Foundations/Swatch',
  tags: ['autodocs', 'stable'],
  component: Swatch,
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof Swatch>;

/** One colour, with the role’s name and the variable behind it. */
export const Single: Story = {
  args: { name: 'accent.primary', value: semanticTokens.accent.primary, detail: 'var(--ds-accent-primary)' },
};

/** The name under a well as wide as its column, and the same well where there is no colour. */
export const Stacked: StoryObj = {
  render: () => (
    <div className="grid max-w-xs grid-cols-2 gap-3">
      <Swatch layout="stacked" name="accent.primary" value={semanticTokens.accent.primary} />
      <Swatch layout="stacked" name="No secondary accent" value={null} />
    </div>
  ),
};

/** What a consumer gets for one line: a whole group, titled and laid out. */
export const Group: StoryObj = {
  render: () => <SwatchGroup title="Intent — communicated meaning" entries={semanticTokens.intent} />,
};

/** A `SwatchGroup` at the small size, for a list beside other things. */
export const Dense: StoryObj = {
  render: () => <SwatchGroup title="Surface — elevation" entries={semanticTokens.surface} size="sm" />,
};
