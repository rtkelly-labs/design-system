'use client';

import { useState, useSyncExternalStore } from 'react';
import { LEVELS, useTheme } from '@rtkelly-labs/design-system';
import { CardFrame } from './CardFrame';
import { CARDS } from './cards';
import { CARD_FORMATS, CARD_FORMAT_IDS, isCardFormat, type CardFormat } from './formats';

const never = () => () => {};
const formatFromUrl = (): CardFormat => {
  const asked = new URLSearchParams(window.location.search).get('format');
  return isCardFormat(asked) ? asked : 'landscape';
};

/**
 * One card on a plain ground, with a format picker. `?format=<format>` pins the
 * frame for a capture, as `?level=` pins the Level; under `?embed=1` the picker
 * goes with the rest of the furniture.
 */
export function CardStage({ card }: { card: string }) {
  const def = CARDS.find((c) => c.id === card);
  if (!def) throw new Error(`No card "${card}" in src/cards/cards.tsx`);
  const { level } = useTheme();
  const asked = useSyncExternalStore(never, formatFromUrl, () => 'landscape' as CardFormat);
  const [picked, setPicked] = useState<CardFormat | null>(null);
  const format = picked ?? asked;
  return (
    <main id="main-content" className="flex flex-col items-center gap-5 bg-surface-sunken p-6 [[data-embed]_&]:p-0">
      <div role="group" aria-label="Card format" className="flex gap-2 font-mono text-xs [[data-embed]_&]:hidden">
        {CARD_FORMAT_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === format}
            onClick={() => setPicked(id)}
            className="cursor-pointer border-2 border-edge-strong bg-surface-base px-3 py-1 font-bold text-content-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse"
          >
            {CARD_FORMATS[id].label}
          </button>
        ))}
      </div>
      <div className="max-w-full overflow-x-auto">
        <CardFrame
          format={format}
          index={CARDS.indexOf(def) + 1}
          total={CARDS.length}
          levelLabel={def.fixedLevel ? 'Both Levels' : LEVELS[level].label}
          statement={def.statement}
          gloss={def.gloss}
        >
          {def.render({ level, format })}
        </CardFrame>
      </div>
    </main>
  );
}
