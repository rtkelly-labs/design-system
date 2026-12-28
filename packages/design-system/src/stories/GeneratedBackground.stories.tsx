import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Button } from '../components/Button';
import { GeneratedBackground, type GeneratedBackgroundProps } from '../components/GeneratedBackground';
import { contourBackground } from '../lib/backgrounds/generators/contour';
import { flowFieldBackground } from '../lib/backgrounds/generators/flow-field';
import { isoCubesBackground } from '../lib/backgrounds/generators/iso-cubes';
import { isoTerrainBackground } from '../lib/backgrounds/generators/iso-terrain';
import { radialDashesBackground } from '../lib/backgrounds/generators/radial-dashes';
import { ridgelineBackground } from '../lib/backgrounds/generators/ridgeline';
import { BACKGROUNDS } from '../lib/backgrounds/registry';
import type { BackgroundFamily } from '../lib/backgrounds/types';

const meta: Meta<typeof GeneratedBackground> = {
  title: 'Components/Layout/GeneratedBackground',
  component: GeneratedBackground,
  tags: ['autodocs', 'preview'],
  args: { background: flowFieldBackground },
  argTypes: { background: { control: false } },
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof GeneratedBackground>;

const panel = 'relative isolate overflow-hidden bg-surface-base text-content-primary';

function Backed(props: GeneratedBackgroundProps) {
  return (
    <section className={`${panel} min-h-[28rem] p-8 sm:p-16`}>
      <GeneratedBackground {...props} />
      <div className="relative max-w-xl space-y-4">
        <h2 className="text-3xl font-bold">Every run, and what it changed</h2>
        <p>
          A backdrop is quiet enough to read on. The strongest mark a word can land on still leaves it at the contrast
          body text needs, on both themes.
        </p>
      </div>
    </section>
  );
}

/** A still behind text: an SVG in the page, with no script. */
export const Default: Story = { render: (args) => <Backed {...args} /> };

function WithPause(props: GeneratedBackgroundProps) {
  const [paused, setPaused] = useState(false);
  return (
    <section className={`${panel} min-h-[28rem] p-8 sm:p-16`}>
      <GeneratedBackground {...props} animated paused={paused} />
      <div className="relative">
        <Button onClick={() => setPaused((was) => !was)}>{paused ? 'Play' : 'Pause'}</Button>
      </div>
    </section>
  );
}

/** Playing. Motion that lasts more than a few seconds needs a control that stops it. */
export const Animated: Story = { render: (args) => <WithPause {...args} /> };

/**
 * Floating on a liquid. Move over it, or hold and drag. `strength`, `reach` and `settle` tune it, and the default is slight.
 * It draws only while something is out of place, and not at all for a reader who asked for less motion.
 */
export const FluidPointer: Story = {
  args: { background: contourBackground, fluid: true },
  render: (args) => <div className="touch-pan-y touch-pinch-zoom"><Backed {...args} /></div>,
};

/** At full strength, with nothing on top. */
export const AsArt: Story = {
  args: { background: isoTerrainBackground, use: 'art' },
  render: (args) => (
    <div className={`${panel} h-[28rem]`}>
      <GeneratedBackground {...args} />
    </div>
  ),
};

/** Two Roles. The colour runs along whatever the background is about, which here is distance. */
export const TwoColours: Story = {
  args: { background: ridgelineBackground, use: 'art', accent: 'secondary', accentTo: 'primary' },
  render: AsArt.render,
};

/**
 * Clear space round the words. Each piece of text is marked `data-clear`, and the drawing leaves out whole
 * shapes where they stand, so it can be at full strength with words on it. The words stand in the liquid like stones.
 */
export const ClearSpace: Story = {
  args: { background: isoCubesBackground, use: 'art', clearSpace: true, fluid: true },
  render: (args) => (
    <section className={`${panel} min-h-[36rem] touch-pan-y touch-pinch-zoom p-8 sm:p-16`}>
      <GeneratedBackground {...args} />
      <div className="relative max-w-xl space-y-6">
        <h2 className="text-6xl font-bold sm:text-8xl" data-clear>Design System</h2>
        <p className="max-w-sm" data-clear>The drawing passes between the letters and round this paragraph, and never under them.</p>
        <Button data-clear="box">Read the guide</Button>
      </div>
    </section>
  ),
};

/** A centred background moved to one side, so its middle is where the text is not. */
export const OffCentre: Story = {
  args: { background: radialDashesBackground, scene: { originX: 0.82 } },
  render: (args) => <Backed {...args} />,
};

function Gallery({ family, ...props }: { family: BackgroundFamily } & Omit<GeneratedBackgroundProps, 'background'>) {
  return (
    <ul className="grid gap-4 bg-surface-base p-4 text-content-primary sm:grid-cols-2 lg:grid-cols-3">
      {BACKGROUNDS.filter((background) => background.family === family).map((background) => (
        <li key={background.name}>
          <div className={`${panel} aspect-video`}>
            <GeneratedBackground {...props} background={background} use="art" />
          </div>
          <p className="mt-2 font-bold">{background.label}</p>
          <p className="text-sm text-content-secondary">{background.description}</p>
        </li>
      ))}
    </ul>
  );
}

/** Every background, by family, at full strength. This one: patterns that repeat across a plane. */
export const Lattice: Story = { render: ({ background: _, ...args }) => <Gallery {...args} family="lattice" /> };
/** Currents, waves and networks. */
export const Field: Story = { render: ({ background: _, ...args }) => <Gallery {...args} family="field" /> };
/** About a centre, which `scene.originX` and `originY` move. */
export const Radial: Story = { render: ({ background: _, ...args }) => <Gallery {...args} family="radial" /> };
/** Ground and horizons. */
export const Terrain: Story = { render: ({ background: _, ...args }) => <Gallery {...args} family="terrain" /> };
/** Solids and floors in isometric. */
export const Isometric: Story = { render: ({ background: _, ...args }) => <Gallery {...args} family="isometric" /> };
