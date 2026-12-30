'use client';

import { useState } from 'react';
import {
  BACKGROUNDS,
  BACKGROUND_FAMILIES,
  Button,
  GeneratedBackground,
  SegmentedControl,
  contourBackground,
} from '@rtkelly-labs/design-system';
import type { Background, BackgroundFamily } from '@rtkelly-labs/design-system';

const titled = (word: string) => word[0].toUpperCase() + word.slice(1);

/**
 * Every generated background, tried behind real text: pick one, let it move, stir it,
 * and see it at the strength a page would use or at full strength.
 */
export default function BackgroundsApp() {
  const [family, setFamily] = useState<BackgroundFamily>(contourBackground.family);
  const [background, setBackground] = useState<Background>(contourBackground);
  const [use, setUse] = useState<'backdrop' | 'art'>('backdrop');
  const [playing, setPlaying] = useState(false);

  return (
    <div className="bg-surface-base text-content-primary">
      <section
        aria-labelledby="background-name"
        className="relative isolate flex min-h-[28rem] touch-pan-y touch-pinch-zoom flex-col justify-between gap-10 border-b-2 border-edge-strong p-6 sm:p-10"
      >
        <GeneratedBackground key={background.name} background={background} use={use} animated={playing} fluid />
        {/* Art has nothing on top of it, so at full strength the words stand on a panel of their own. */}
        <div className={`relative max-w-xl ${use === 'art' ? 'border-2 border-edge-strong bg-surface-raised p-5' : ''}`}>
          <h1 id="background-name" className="m-0 font-display text-4xl font-extrabold">
            {background.label}
          </h1>
          <p className="m-0 mt-3 text-lg text-content-secondary">{background.description}</p>
          <p className="m-0 mt-3">
            Behind text it is quiet enough to read on, on either Level. At full strength it is a picture, and words go on
            a panel. Move over it to stir it, or hold and drag.
          </p>
        </div>
        <div className={`relative flex flex-wrap items-center gap-4 ${use === 'art' ? 'self-start border-2 border-edge-strong bg-surface-raised p-3' : ''}`}>
          <Button variant="primary" onClick={() => setPlaying((was) => !was)}>
            {playing ? 'Pause loop' : 'Play loop'}
          </Button>
          <SegmentedControl
            label="Strength"
            value={use}
            onValueChange={(next) => setUse(next as 'backdrop' | 'art')}
            choices={[
              { value: 'backdrop', label: 'Behind text' },
              { value: 'art', label: 'Full strength' },
            ]}
          />
        </div>
      </section>

      <section aria-label="Choose a background" className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-10">
        <SegmentedControl
          label="Family"
          hideLabel
          data-control-size="sm"
          value={family}
          onValueChange={(next) => setFamily(next as BackgroundFamily)}
          choices={BACKGROUND_FAMILIES.map((value) => ({ value, label: titled(value) }))}
        />
        <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 lg:grid-cols-4">
          {BACKGROUNDS.filter((each) => each.family === family).map((each) => (
            <li key={each.name}>
              <button
                type="button"
                aria-pressed={each.name === background.name}
                onClick={() => setBackground(each)}
                className="group flex w-full cursor-pointer flex-col border-2 border-edge-strong bg-surface-raised p-0 text-left text-content-primary aria-pressed:border-accent-primary"
              >
                <span className="relative block aspect-video w-full overflow-hidden bg-surface-base">
                  <GeneratedBackground background={each} use="art" />
                </span>
                <span className="block border-t-2 border-edge-strong px-3 py-2 font-bold group-aria-pressed:border-accent-primary group-aria-pressed:text-accent-primary">
                  {each.label}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
