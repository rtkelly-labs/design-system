'use client';

import '@fontsource/big-shoulders-display/latin-900.css';
import type { CSSProperties, ReactNode } from 'react';
import { BACKGROUNDS, GeneratedBackground, cn } from '@rtkelly-labs/design-system';
import type { PostFrameSize } from '../formats';
import { armPath, lineAt } from './arms';
import { Flap, Slam } from './Flap';
import { pileFaces, type Face } from './pile';
import { AT, PER_BACKGROUND, SHOWN, arrive, between, held, leave } from './timing';

/** Where words may stand in a story: clear of what the apps draw over it at the top, the bottom and the right. */
const BOARD = { left: 32, top: 92, width: 262 };

const ACCENTS = ['primary', 'secondary', 'tertiary'] as const;

/** The ones that read in a fifth of a second, in an order where no two alike are neighbours. */
const PICKED = [
  'broken-ring', 'hex-grid', 'ridgeline', 'iso-cubes', 'truchet-arcs', 'swept-polygons', 'triangle-grid',
  'brockmann-arcs', 'iso-blocks', 'cell-mask', 'spiral-mesh', 'ribbon-grid', 'iso-terrain', 'weave',
].map((name) => {
  const found = BACKGROUNDS.find((each) => each.name === name);
  if (!found) throw new Error(`No background "${name}"`);
  return found;
});

/** The thing being counted, as it is counted: a hard cut to another drawing on every step. */
function Counted({ frame, size }: { frame: number; size: PostFrameSize }) {
  const step = Math.min(SHOWN - 1, Math.floor(frame / PER_BACKGROUND));
  const background = PICKED[step]!;
  return (
    <GeneratedBackground
      background={background}
      use="art"
      brightness={2.4}
      accent={ACCENTS[step % 3]!}
      at={held(frame, 2) / 240}
      // Composed close up, so its lines are thick enough for a feed's compression.
      scene={{ width: size.width * 1.15, height: size.height * 1.15 }}
    />
  );
}

const CELL = 40;

/** Squares that swell until they are the frame, in rings out from the board, and then let it go again the same way. */
function Squares({ frame, size }: { frame: number; size: PostFrameSize }) {
  const now = held(frame, 2);
  if (now < AT.squares || now >= AT.squaresGone) return null;
  const squares: ReactNode[] = [];
  const middle = { x: 160, y: 250 };
  const far = Math.hypot(size.width, size.height) * 0.75;
  for (let y = 0; y < size.height; y += CELL) {
    for (let x = 0; x < size.width; x += CELL) {
      const wait = (Math.hypot(x + CELL / 2 - middle.x, y + CELL / 2 - middle.y) / far) * 5;
      const grown = between(now, AT.squares + wait, AT.squares + wait + 6);
      const gone = between(now, AT.accents + wait, AT.accents + wait + 6);
      const side = Math.round(CELL * Math.min(1, grown * 1.05) * (1 - gone));
      if (side > 0) squares.push(<rect key={`${x} ${y}`} x={x + (CELL - side) / 2} y={y + (CELL - side) / 2} width={side} height={side} />);
    }
  }
  return <svg className="absolute inset-0 size-full fill-accent-primary" shapeRendering="crispEdges" viewBox={`0 0 ${size.width} ${size.height}`}>{squares}</svg>;
}

const ARMS = ACCENTS.map((_, arm) => armPath(arm));
/** A point in the middle of the first arm, which the camera goes into. */
const INTO = (() => {
  const angle = 330;
  const radius = (lineAt(0, angle) + lineAt(1, angle)) / 2;
  const turn = (angle * Math.PI) / 180;
  return { x: radius * Math.sin(turn), y: -radius * Math.cos(turn) };
})();
const LINE = 'stroke-surface-base';

/** The three accents wound together. It arrives spinning, slows to a stop, and the camera goes through one arm. */
function Spiral({ frame }: { frame: number }) {
  const now = held(frame, 2);
  const turned = (1 - arrive(between(now, AT.accents, AT.into - 6))) * 300;
  const zoom = 1 + leave(between(now, AT.into - 2, AT.surfaces - 2)) * 26;
  // The middle stands low in the frame, under the board. Zooming keeps `INTO` where it is and moves it to the centre.
  const near = Math.min(1, between(now, AT.into - 2, AT.surfaces - 6));
  const scale = 3.6;
  const at = { x: 180 + INTO.x * scale * (1 - near), y: 455 + (320 - 455) * near + INTO.y * scale * (1 - near) };
  return (
    <svg className={cn('absolute inset-0 size-full', LINE)} viewBox="0 0 360 640" strokeLinejoin="round">
      <g transform={`translate(${at.x} ${at.y}) scale(${scale * zoom}) translate(${-INTO.x} ${-INTO.y}) rotate(${-turned})`}>
        {ARMS.map((path, arm) => (
          <path key={path} d={path} strokeWidth={4} vectorEffect="non-scaling-stroke" fill={`var(--ds-accent-${ACCENTS[arm]})`} />
        ))}
      </g>
    </svg>
  );
}

const PILE = { size: 58, x: 180, y: 424, tiers: 6 };
const mixed = (accent: string, share: number) => `color-mix(in srgb, var(--ds-accent-${accent}) ${share}%, var(--ds-surface-base))`;
/** Chalk at full strength; ink on paper stepped down, so three dark faces do not flatten. */
const FACES: Record<'chalk' | 'ink', Record<Face, string>> = {
  chalk: { top: mixed('primary', 100), left: mixed('secondary', 100), right: mixed('tertiary', 100) },
  ink: { top: mixed('primary', 100), left: mixed('secondary', 55), right: mixed('tertiary', 25) },
};

/** Cubes that a passing line pushes along. The camera backs out of the top one's face. */
function Pile({ frame, line, ink }: { frame: number; line: number; ink: boolean }) {
  const now = held(frame, 2);
  const zoom = 1 + (1 - arrive(between(now, AT.surfaces - 2, AT.out))) * 15;
  const face = { x: PILE.x, y: PILE.y + PILE.size / 2 };
  return (
    <svg className="absolute inset-0 size-full" viewBox="0 0 360 640" strokeLinejoin="round">
      <g
        transform={`translate(${face.x} ${face.y}) scale(${zoom}) translate(${-face.x} ${-face.y})`}
        className={ink ? 'stroke-content-primary' : 'stroke-surface-base'}
        strokeWidth={ink ? 1.75 : 3}
      >
        {pileFaces(PILE, line).map(({ face: side, points }, index) => (
          <polygon key={index} points={points.map((v) => v.toFixed(1)).join(' ')} fill={FACES[ink ? 'ink' : 'chalk'][side]} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/** What the board says, from when. */
const WORDS = [
  { from: 0, word: 'Backgrounds', size: 40 },
  { from: AT.accents, word: 'Accents', size: 60 },
  { from: AT.surfaces, word: 'Surfaces', size: 56 },
  { from: AT.system, word: 'System', size: 66 },
] as const;

function reading(frame: number): { value: string; was: string; since: number } {
  if (frame < AT.accents) {
    const step = Math.min(SHOWN - 1, Math.floor(frame / PER_BACKGROUND));
    const count = (at: number) => String(Math.round((Math.max(0, at) / (SHOWN - 1)) * (BACKGROUNDS.length - 1)) + 1);
    return { value: count(step), was: count(step - 1), since: step === 0 ? 9 : frame - step * PER_BACKGROUND };
  }
  if (frame < AT.surfaces) return { value: '3', was: String(BACKGROUNDS.length), since: frame - AT.accents };
  if (frame < AT.system) return { value: '2', was: '3', since: frame - AT.surfaces };
  return { value: '1', was: '2', since: frame - AT.system };
}

/** The one thing that stays put. It is pressed into its own shadow each time the number changes scene. */
function Board({ frame }: { frame: number }) {
  const { value, was, since } = reading(frame);
  const word = WORDS.findLast(({ from }) => frame >= from)!;
  const pressed = frame >= AT.accents && since < 4;
  const signed = frame - AT.signed;
  return (
    <div className="absolute" style={{ left: BOARD.left, top: BOARD.top, width: BOARD.width }}>
      <div
        className={cn('border-[3px] border-edge-strong bg-surface-raised px-4 pt-2 pb-3 text-content-primary', pressed ? 'translate-x-2 translate-y-2' : 'shadow-[8px_8px_0_var(--ds-shadow-color)]')}
      >
        <Flap value={value} was={was} since={since} />
        <div className="mt-2 flex h-[60px] items-end" style={{ fontSize: word.size }}><Slam since={word.from === 0 ? 9 : frame - word.from - 2}>{word.word}</Slam></div>
      </div>
      {signed >= 0 ? (
        <p
          data-signature
          className="m-0 mt-5 w-fit border-[3px] border-edge-strong bg-accent-primary px-3 py-1.5 text-[15px] font-bold text-content-inverse"
          style={{ transform: `translateX(${[-120, -40, 10, 0][Math.min(3, Math.floor(signed / 2))]}%)`, marginLeft: signed < 6 ? -BOARD.left : 0 }}
        >
          design-system.ryankelly.dev
        </p>
      ) : null}
    </div>
  );
}

function Scene({ frame, size, line, ink }: { frame: number; size: PostFrameSize; line: number; ink: boolean }) {
  return (
    <>
      {frame < AT.accents ? <Counted frame={frame} size={size} /> : frame < AT.surfaces - 2 ? <Spiral frame={frame} /> : <Pile frame={frame} line={line} ink={ink} />}
      <Squares frame={frame} size={size} />
      <Board frame={frame} />
    </>
  );
}

/**
 * Forty backgrounds, three accents, two surfaces, one system. The number is the
 * thread: it stays where it is while the picture under it changes, and each
 * change has a cause in the one before.
 */
export function Countdown({ frame, size }: { frame: number; size: PostFrameSize }) {
  // The line crosses in hard steps, a cube's half-width at a time.
  const crossed = between(held(frame, 3), AT.line, AT.lineEnd);
  const swept = Math.round((-10 + crossed * (size.width + 20)) / 10) * 10;
  // One system: once it has passed, the cubes it pushed go home, one after another.
  const home = between(held(frame, 3), AT.home, AT.homeEnd);
  const line = swept * (1 - home);
  const cut = Math.max(0, size.width - swept);
  const full: CSSProperties = { width: size.width, height: size.height };
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div data-theme="slate" className="absolute inset-0 bg-surface-base" style={full}>
        <Scene frame={frame} size={size} line={line} ink={false} />
      </div>
      {frame >= AT.line ? (
        <>
          <div data-theme="sketch" className="absolute inset-0 bg-surface-base" style={{ ...full, clipPath: `inset(0 ${cut}px 0 0)` }}>
            <Scene frame={frame} size={size} line={line} ink />
          </div>
          {crossed < 1 ? <div data-theme="sketch" className="absolute inset-y-0 w-1.5 bg-content-primary" style={{ left: swept - 3 }} /> : null}
        </>
      ) : null}
    </div>
  );
}
