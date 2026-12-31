import type { Meta, StoryObj } from '@storybook/react-vite';
import { semanticTokens } from '../lib/theme';
import { Swatch, SwatchGroup } from '../components/Swatch';
import { Badge } from '../components/Badge';
import { NoteBlock } from '../components/NoteBlock';

/**
 * Reference for the semantic layer. Components should address these roles
 * rather than the raw brutalist palette, so a retheme is a change to
 * `theme.css` alone.
 */
const meta: Meta = {
  title: 'Foundations/Semantic Tokens',
  tags: ['autodocs', 'stable'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Colours named for the job they do: emphasis, intent, surface, text and border. Build with these and not with a hue, so that a change of theme is a change to the tokens alone.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/** Every role, by the job it does. The colours follow the `Level` in the toolbar. */
export const Roles: Story = {
  render: () => (
    <div style={{ maxWidth: '640px', color: semanticTokens.text.primary }}>
      <SwatchGroup title="Accent — visual hierarchy" entries={semanticTokens.accent} />
      <SwatchGroup title="Intent — communicated meaning" entries={semanticTokens.intent} />
      <SwatchGroup title="Surface — elevation" entries={semanticTokens.surface} />
      <SwatchGroup title="Text — prominence" entries={semanticTokens.text} />
      <SwatchGroup title="Border — rule weight" entries={semanticTokens.border} />
    </div>
  ),
};

/** The same roles as a component takes them: emphasis on the first row, intent on the second. */
export const AppliedToComponents: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '640px' }}>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Badge accent="primary">Primary</Badge>
        <Badge accent="secondary">Secondary</Badge>
        <Badge accent="tertiary">Tertiary</Badge>
        <Badge accent="quiet">Quiet</Badge>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Badge accent="info">Info</Badge>
        <Badge accent="success">Success</Badge>
        <Badge accent="warning">Warning</Badge>
        <Badge accent="danger">Danger</Badge>
      </div>

      <NoteBlock type="note">Intent roles survive a retheme; hue names do not.</NoteBlock>
      <NoteBlock type="warning">Legacy palette names still resolve identically.</NoteBlock>
    </div>
  ),
};

/** Each text role on each surface it may sit on. */
export const TextOnSurfaces: Story = {
  render: () => (
    <div className="grid max-w-2xl gap-4">
      {(['bg-surface-base', 'bg-surface-raised', 'bg-surface-sunken'] as const).map((surface) => (
        <div key={surface} className={`${surface} grid gap-1 border border-edge-default p-4 type-body`}>
          <span className="type-code text-content-muted">{surface}</span>
          <span className="text-content-primary">Primary: what the reader came for</span>
          <span className="text-content-secondary">Secondary: what supports it</span>
          <span className="text-content-muted">Muted: what they can skip</span>
        </div>
      ))}
    </div>
  ),
};
