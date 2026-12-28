import { cn } from '@rtkelly-labs/design-system';
import { hourAngle, minuteAngle, onFace, ringAngle, ringPath } from './dial';
import { spoken, talkId, TALKS } from './talks';

/** The face is drawn a hundred units from the middle to the outside of the case. */
const RINGS = 66;
const NUMERALS = 77;
const GAP = 45;
const HOLE = 0.7;
const BAND = RINGS / (TALKS.length + HOLE);

/** Written out in full so that Tailwind finds them. Paper steps down in strength every three rings. */
const FILL = [
  'fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary',
  'fill-accent-primary sketch:fill-accent-primary/55', 'fill-accent-secondary sketch:fill-accent-secondary/55', 'fill-accent-tertiary sketch:fill-accent-tertiary/55',
  'fill-accent-primary sketch:fill-accent-primary/25', 'fill-accent-secondary sketch:fill-accent-secondary/25', 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
];
const RING = TALKS.map((_, ring) => ringPath(Number((BAND * (ring + HOLE)).toFixed(3)), Number((BAND * (ring + 1 + HOLE)).toFixed(3)), GAP));
const TICKS = Array.from({ length: 60 }, (_, minute) => {
  const [x1, y1] = onFace(92, minute * 6);
  const [x2, y2] = onFace(minute % 5 ? 89 : 85.5, minute * 6);
  return { x1, y1, x2, y2, strokeWidth: minute % 5 ? 0.8 : 2.4 };
});
const NUMERAL = Array.from({ length: 12 }, (_, at) => {
  const [x, y] = onFace(NUMERALS, (at + 1) * 30);
  const talk = TALKS.find(({ hour }) => hour % 12 === (at + 1) % 12);
  return { numeral: at + 1, talk, style: { left: `${(50 + x / 2).toFixed(3)}%`, top: `${(50 + y / 2).toFixed(3)}%` } };
});

/** A hand, from its tail past the middle to its tip, edged in the ground so that it reads over any ring. */
function Hand({ width, reach, tail, angle }: { width: number; reach: number; tail: number; angle: number }) {
  return (
    <rect
      x={-width / 2}
      y={-reach}
      width={width}
      height={reach + tail}
      transform={`rotate(${angle})`}
      className="fill-content-primary stroke-surface-base [paint-order:stroke]"
      strokeWidth={2}
    />
  );
}

/**
 * A station clock whose face is the programme: nine rings for nine talks, each open at the hour it
 * begins. The hour hand picks up each ring as it gets there, so by the last talk all nine are open together.
 */
export function Clock({ minutes, className }: { minutes: number; className?: string }) {
  const now = Math.floor(minutes / 60);
  return (
    <div className={cn('relative aspect-square select-none [container-type:inline-size]', className)}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        {/* The side of the case, seen a little from the left, as a button's shadow is. */}
        <circle cx={4} cy={4} r={99} className="fill-content-secondary" />
        <circle r={99} className="fill-content-primary stroke-surface-base" strokeWidth={1.2} />
        <circle r={94.5} className="fill-surface-base" />
        <g className="stroke-content-primary">{TICKS.map((tick) => <line key={`${tick.x1} ${tick.y1}`} {...tick} />)}</g>
        <g className="midnight:stroke-surface-base midnight:stroke-[4px] sketch:stroke-content-primary sketch:stroke-[1.5px]">
          {RING.map((path, ring) => (
            <path key={path} d={path} transform={`rotate(${ringAngle(TALKS[ring]!.hour, minutes)})`} vectorEffect="non-scaling-stroke" className={FILL[ring]} />
          ))}
        </g>
        <Hand width={6.5} reach={45} tail={12} angle={hourAngle(minutes)} />
        <Hand width={3.6} reach={68} tail={15} angle={minuteAngle(minutes)} />
        <circle r={5.5} className="fill-content-primary" />
      </svg>
      <nav aria-label="Talks by hour" className="font-display text-[8cqw] leading-none font-bold">
        {NUMERAL.map(({ numeral, talk, style }) => {
          const place = 'absolute grid size-[12cqw] -translate-1/2 place-items-center';
          return talk ? (
            <a
              key={numeral}
              href={`#${talkId(talk.hour)}`}
              aria-label={`${spoken(talk.hour)}, ${talk.title}`}
              aria-current={talk.hour === now ? 'time' : undefined}
              style={style}
              className={cn(place, 'text-content-primary no-underline hover:bg-content-primary hover:text-surface-base')}
            >
              {numeral}
            </a>
          ) : (
            <span key={numeral} aria-hidden="true" style={style} className={cn(place, 'text-content-primary')}>{numeral}</span>
          );
        })}
      </nav>
    </div>
  );
}

/** One talk's own ring, open at its hour. */
export function RingMark({ ring, className }: { ring: number; className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className={cn('midnight:stroke-none sketch:stroke-content-primary', className)} strokeWidth={2.5}>
      <path d={ringPath(22, 47, GAP)} transform={`rotate(${TALKS[ring]!.hour * 30})`} className={FILL[ring]} />
    </svg>
  );
}
