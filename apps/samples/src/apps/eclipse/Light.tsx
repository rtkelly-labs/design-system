import { cn } from '@rtkelly-labs/design-system';

/** The disc, in its own units: its centre is 0,0. */
const R = 400;

/** The middle of the light is up and to the right of the disc's, by this share of a ring's distance from the edge. */
const ASIDE = [0.72, -0.42] as const;

const ACCENTS = ['fill-accent-primary', 'fill-accent-secondary', 'fill-accent-tertiary'] as const;

const circle = (out: number) => `M${ASIDE[0] * out - R - out} ${ASIDE[1] * out}a${R + out} ${R + out} 0 1 0 ${2 * (R + out)} 0a${R + out} ${R + out} 0 1 0 ${-2 * (R + out)} 0Z`;

/** The light fades by thinning: every ring is narrower than the last, and further from it. */
const RINGS: { d: string; accent: string }[] = [];
for (let out = 0, i = 0; i < 24; i++) {
  const width = Math.max(2.5, 44 * 0.8 ** i);
  RINGS.push({ d: circle(out) + circle(out + width), accent: ACCENTS[i < 3 ? 0 : i < 8 ? 1 : 2] });
  out += width + 5 + i * 1.9;
}

/** The light round a disc that stands in front of it. The disc is as wide as this is. */
export function Light({ className }: { className?: string }) {
  return (
    <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true" fillRule="evenodd" className={cn('overflow-visible', className)}>
      {RINGS.map(({ d, accent }) => <path key={d} d={d} className={accent} />)}
    </svg>
  );
}
