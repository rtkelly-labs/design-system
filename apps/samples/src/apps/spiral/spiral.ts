/**
 * A spiral of three arms of one even width. Angles are in degrees clockwise from straight up. Lengths
 * are hundredths of the distance from the middle to the spiral's left side.
 */

/** The arms all end here, past the right, where the page crops them. */
const END = 510;
/** How many turns an arm takes to come from the middle to the left side. */
const TURNS = 1.8;
/** How far an arm has come at its end, where the left side is 1. */
const LAST = 1 + (END - 270) / (360 * TURNS);
/** Three arms lie side by side in each turn. */
const LANE = 1 / (3 * TURNS);

type Point = [number, number];

/** How far out a line of the spiral is at an angle. Line 0 is the outside, and every third belongs to the same arm. */
export function lineAt(line: number, angle: number): number {
  return 100 * Math.max(0, LAST - line * LANE - (END - angle) / (360 * TURNS));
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
