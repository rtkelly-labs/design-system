/**
 * A spiral of three arms, and two hands that end on its lines. Angles are in degrees clockwise from
 * straight up. Lengths are hundredths of the distance from the middle to the spiral's left side.
 */
/** The arms all end here, past the right, where the page crops them. */
const END = 510;
/** How many turns an arm takes to come from the middle to the left side. */
const TURNS = 4;
/** How quickly an arm widens on its way out. High enough that it starts as a point. */
const TAPER = 3.4;
/** How far an arm has come at its end, where the left side is 1. */
const LAST = 1 + (END - 270) / (360 * TURNS);
/** Three arms lie side by side in each turn. */
const LANE = 1 / (3 * TURNS);

type Point = [number, number];

/** How far out a line of the spiral is at an angle. Line 0 is the outside, and every third belongs to the same arm. */
export function lineAt(line: number, angle: number): number {
  const along = LAST - line * LANE - (END - angle) / (360 * TURNS);
  return 100 * Math.max(0, along) ** TAPER;
}

const point = (radius: number, angle: number): Point => {
  const turn = (angle * Math.PI) / 180;
  return [radius * Math.sin(turn), -radius * Math.cos(turn)];
};
/** Rounded, so server and browser agree. */
const write = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** A curve along a line of the spiral, from where the pen already is at the first angle. */
function follow(line: number, from: number, to: number): string {
  const count = Math.max(1, Math.ceil(Math.abs(to - from) / 15));
  const step = (to - from) / count;
  const at = (angle: number) => point(lineAt(line, angle), angle);
  /** A third of the way along the tangent, which is where a cubic curve wants its handles. */
  const reach = (angle: number): Point => {
    const [ahead, behind] = [at(angle + 0.01), at(angle - 0.01)];
    return [((ahead[0] - behind[0]) / 0.02) * (step / 3), ((ahead[1] - behind[1]) / 0.02) * (step / 3)];
  };
  return Array.from({ length: count }, (_, index) => {
    const [a, b] = [from + index * step, from + (index + 1) * step];
    const [p, q, m, n] = [at(a), at(b), reach(a), reach(b)];
    return `C${write([p[0] + m[0], p[1] + m[1]])} ${write([q[0] - n[0], q[1] - n[1]])} ${write(q)}`;
  }).join('');
}

/** One arm, between its own line and the next one in. */
export function armPath(arm: number): string {
  const from = END - (LAST - arm * LANE) * 360 * TURNS;
  const start = write(point(lineAt(arm, from), from));
  return `M${start}${follow(arm, from, END)}L${write(point(lineAt(arm + 1, END), END))}${follow(arm + 1, END, from)}Z`;
}

/** The line whose distance is nearest to a length, for a hand at an angle from 100 up to 460. */
export function nearestLine(angle: number, length: number): number {
  const lines = [1, 2, 3, 4, 5, 6, 7];
  return lines.reduce((best, line) => (Math.abs(lineAt(line, angle) - length) < Math.abs(lineAt(best, angle) - length) ? line : best));
}

/** The closest line to the middle that is still far enough out for a hand to begin on. */
export const innerLine = (angle: number) => [9, 8, 7, 6, 5, 4, 3, 2].find((line) => lineAt(line, angle) >= 1.6) ?? 1;

export interface Hand {
  angle: number;
  /** About how far out it ends. It ends on the nearest line, and begins on the innermost. */
  to: number;
  /** How wide where it ends. It begins as a point. */
  tip: number;
}

const POINT = 0.3;

/** A hand from one line of the spiral out to another. Its ends take their curves. */
export function handPath({ angle, to, tip }: Hand): string {
  const turned = ((((angle - 100) % 360) + 360) % 360) + 100;
  const [near, far] = [innerLine(turned), nearestLine(turned, to)];
  const [inner, outer] = [lineAt(near, turned), lineAt(far, turned)];
  const end = (line: number, radius: number, width: number, way: 1 | -1) => {
    const side = (Math.asin(width / 2 / radius) * 180) / Math.PI;
    return [-1, -0.5, 0, 0.5, 1].map((share) => turned + way * share * side).map((at) => write(point(lineAt(line, at), at)));
  };
  return `M${[...end(far, outer, tip, 1), ...end(near, inner, POINT, -1)].join('L')}Z`;
}

/** The long hand moves in steps of five degrees. */
export const DEGREES = 5;
const ROUND = 360 / DEGREES;

/** The step that points in a direction, the shortest way round from where the hand is. Steps go on past a full turn. */
export function stepTowards(at: number, degrees: number): number {
  const away = (Math.round(degrees / DEGREES) - at) % ROUND;
  return at + ((away + ROUND * 1.5) % ROUND) - ROUND / 2;
}
