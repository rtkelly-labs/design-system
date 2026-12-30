import { cn } from '@rtkelly-labs/design-system';

/** From one line to the next. The horizon is at 0, and so is the middle of the sun from side to side. */
const PITCH = 11;
const TOP = -82 * PITCH;
const BOTTOM = 42 * PITCH;
const EDGE = 1600;

const SUN = { y: -108, r: 262 };

/** The same mess every time: a number from 0 to 1 for the `k`th thing on a line. */
function chance(line: number, k: number) {
  const value = Math.sin(line * 12.9898 + k * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** A line along `y` through these places, as thick at each as `thick` says, where 1 would touch the next line. */
function stroke(y: number, places: number[], thick: (x: number) => number) {
  const side = (sign: number) => places.map((x) => `${x.toFixed(0)} ${(y + (sign * thick(x) * PITCH) / 2).toFixed(1)}`);
  return `M${side(-1).join('L')}L${side(1).reverse().join('L')}Z`;
}

const rows = (from: number, to: number) => Array.from({ length: (to - from) / PITCH }, (_, i) => from + (i + 0.5) * PITCH);

/** Lines are thin across the sky and thicken towards the sun, and a little towards the horizon. */
const SKY = rows(TOP, 0).map((y) => {
  const near = Math.sqrt(Math.max(0, (SUN.r + 7) ** 2 - (y - SUN.y) ** 2));
  const low = 0.14 * Math.max(0, 1 + y / 430) ** 3;
  const thick = (x: number) => 0.13 + low + 0.5 * Math.exp((SUN.r - Math.hypot(x, y - SUN.y)) / 95);
  const out = [0, 25, 60, 110, 180, 300, 500].map((step) => near + step).concat(EDGE);
  return stroke(y, out, thick) + stroke(y, out.map((x) => -x), (x) => thick(-x));
}).join('');

const DISC = rows(TOP, 0).filter((y) => Math.abs(y - SUN.y) < SUN.r).map((y) => {
  const half = Math.sqrt(SUN.r ** 2 - (y - SUN.y) ** 2);
  return stroke(y, [-half, half], () => 0.9 - (0.34 * (y - SUN.y + SUN.r)) / (SUN.r - SUN.y));
}).join('');

const ACROSS = Array.from({ length: 21 }, (_, i) => -EDGE + i * 160);
const SEA = rows(0, BOTTOM).map((y, line) => stroke(y, ACROSS, (x) => 0.15 + (0.2 * y) / 282 + 0.06 * Math.sin(x * 0.009 + line * 1.3))).join('');

/** The sun on the water: a wide piece on every line, and a scrap broken off to each side. No two lines agree. */
const GLITTER = rows(0, BOTTOM).flatMap((y, line) => {
  const far = Math.min(1, y / 282);
  const scrap = (side: number, k: number) => ({ x: side * SUN.r * (0.95 + 0.35 * chance(line, k)), half: SUN.r * (0.1 + 0.2 * chance(line, k + 1)) });
  const pieces = [{ x: (chance(line, 1) - 0.5) * 70 * (1 + far), half: SUN.r * (0.95 - 0.5 * far * chance(line, 2)) }];
  if (line > 1) pieces.push(scrap(-1, 3), scrap(1, 5));
  const height = (0.8 - 0.12 * far) * PITCH;
  return pieces.map(({ x, half }) => ({ x: Math.round(x - half), y: y - height / 2, width: Math.round(2 * half), height }));
});

/** A sunset over water. The drawing is 12.21 times as wide as the sun's radius, and its horizon is 66.13% of the way down. */
export function Sunset({ className }: { className?: string }) {
  return (
    <svg viewBox={`${-EDGE} ${TOP} ${2 * EDGE} ${BOTTOM - TOP}`} aria-hidden="true" className={cn('max-w-none', className)}>
      <path d={SKY} className="fill-accent-secondary" />
      <path d={SEA} className="fill-accent-tertiary" />
      <path d={DISC} className="fill-accent-primary" />
      {GLITTER.map((piece) => <rect key={`${piece.x} ${piece.y}`} {...piece} rx="26" className="fill-accent-primary" />)}
    </svg>
  );
}
