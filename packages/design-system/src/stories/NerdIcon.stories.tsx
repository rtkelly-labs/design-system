import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Glyph } from '../components/Glyph';
import { NERD_GLYPHS, NerdIcon, type NerdIconName } from '../components/NerdIcon';

const meta: Meta<typeof NerdIcon> = {
  title: 'Components/Icons/NerdIcon',
  component: NerdIcon,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof NerdIcon>;

/** Glyphs for source control, infrastructure and hardware, each with the `name` that draws it. */
export const DeveloperGlyphs: Story = {
  render: () => {
    const devIcons: NerdIconName[] = [
      'git-branch',
      'git-commit',
      'git-merge',
      'git-pull-request',
      'docker',
      'kubernetes',
      'terminal',
      'database',
      'server',
      'code',
      'bug',
      'cpu',
      'ram',
    ];

    return (
      <div className="p-8 space-y-6 max-w-2xl font-mono">
        <h3 className="font-display text-sm font-bold text-accent-primary">
          Nerd fonts developer glyphs
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {devIcons.map((name) => (
            <div
              key={name}
              className="flex items-center gap-2.5 p-2.5 border-2 border-edge-strong bg-surface-raised"
            >
              <NerdIcon name={name} accent="primary" size="lg" />
              <span className="text-xs text-content-primary truncate">{name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  },
};

/** Beside a label in buttons and badges. The words carry the meaning, so the icon is decoration. */
export const InUI: Story = {
  render: () => (
    <div className="p-8 space-y-6 max-w-2xl font-mono">
      <h3 className="font-display text-sm font-bold text-accent-primary">
        Beside a label
      </h3>

      <div className="flex flex-wrap items-center gap-3">
        <Button>
          <NerdIcon name="terminal" accent="primary" className="me-1.5" />
          Deploy replica
        </Button>
        <Button variant="tertiary">
          <NerdIcon name="trash" accent="danger" className="me-1.5" />
          Purge pod
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge accent="primary">
          <NerdIcon name="git-branch" className="me-1" />
          feat/nerd-fonts-iconography
        </Badge>
        <Badge accent="info">
          <NerdIcon name="docker" className="me-1" />
          v1.28.4-edge
        </Badge>
        <Badge accent="success">
          <NerdIcon name="check" className="me-1" />
          HEALTHY
        </Badge>
      </div>
    </div>
  ),
};

/** Sort marks at the small size: muted where a column is not sorted, accented where it is. */
export const TableSortDemo: Story = {
  render: () => (
    <div className="p-8 max-w-xl font-mono">
      <h3 className="font-display text-sm font-bold text-accent-primary mb-4">
        Monospace table sort headers
      </h3>
      <div role="region" aria-label="Table sort headers" tabIndex={0} className="overflow-x-auto border-2 border-edge-strong bg-surface-base">
        <div className="flex border-b-2 border-edge-strong bg-surface-raised text-xs font-bold">
          <div className="px-4 py-2.5 flex-1 border-e-2 border-edge-strong flex items-center justify-between">
            <span>Repository</span>
            <NerdIcon name="sort" accent="muted" size="sm" />
          </div>
          <div className="px-4 py-2.5 w-32 border-e-2 border-edge-strong flex items-center justify-between text-accent-primary">
            <span>Commits</span>
            <NerdIcon name="sort-asc" accent="primary" size="sm" />
          </div>
          <div className="px-4 py-2.5 w-32 flex items-center justify-between">
            <span>Latency</span>
            <NerdIcon name="sort" accent="muted" size="sm" />
          </div>
        </div>
        <div className="divide-y-2 divide-edge-strong text-xs">
          <div className="flex px-4 py-2 hover:bg-surface-raised transition-colors">
            <span className="flex-1">personal/design-system</span>
            <span className="w-32">42</span>
            <span className="w-32">12ms</span>
          </div>
          <div className="flex px-4 py-2 hover:bg-surface-raised transition-colors">
            <span className="flex-1">personal/ryankelly.dev</span>
            <span className="w-32">99</span>
            <span className="w-32">18ms</span>
          </div>
        </div>
      </div>
    </div>
  ),
};

/** Characters typed as text next to named icons, both through `Glyph`. */
export const TypographicAsciiMix: Story = {
  render: () => (
    <div className="p-8 space-y-4 font-mono">
      <h3 className="font-display text-sm font-bold text-accent-primary">
        Icons and typed glyphs
      </h3>
      <div className="flex flex-wrap items-center gap-3">
        <Glyph accent="primary">-&gt;</Glyph>
        <Glyph accent="secondary">&lt;=</Glyph>
        <Glyph accent="tertiary">::</Glyph>
        <Glyph accent="success">+</Glyph>
        <Glyph accent="danger">x</Glyph>
        <Glyph name="git-branch" accent="primary" />
        <Glyph name="terminal" accent="secondary" />
        <Glyph name="database" accent="info" />
      </div>
    </div>
  ),
};
