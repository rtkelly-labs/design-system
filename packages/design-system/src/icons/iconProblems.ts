/**
 * What in a drawn icon does not match the set. Empty when it does.
 *
 * It holds the path to what makes Material's sharp icons look like one hand: whole numbers on the
 * grid, a clear margin, square corners, straight lines at 0, 45 or 90 degrees, and curves only as
 * whole circles. It cannot say whether the icon looks like the thing. Look at it for that.
 */
export function iconProblems(d: string): string[] {
  const problems = new Set<string>();
  const unknown = d.match(/[^MmLlHhVvAaZz\d\s,.-]/g);
  if (unknown) problems.add(`${[...new Set(unknown)].join(' ')}: only straight lines and whole circles (M L H V A Z)`);
  let x = 0;
  let y = 0;
  let start = [0, 0];
  const inside = (left: number, top: number, right = left, bottom = top) => {
    // Material's icons fill 3 to 21 of the 24, and round ones a little more.
    if (left < 3 || top < 3 || right > 21 || bottom > 21) problems.add('leave the margin clear: lines stay from 3 to 21');
  };
  const line = (toX: number, toY: number) => {
    const across = Math.abs(toX - x);
    const down = Math.abs(toY - y);
    if (across && down && across !== down) problems.add(`${x},${y} to ${toX},${toY}: lines are at 0, 45 or 90 degrees`);
    x = toX;
    y = toY;
    inside(x, y);
  };
  let arcs: number[][] = [];
  const closeArcs = () => {
    const whole = arcs.length === 2 && arcs[0]![1] === arcs[1]![3] && arcs[0]![2] === arcs[1]![4];
    if (arcs.length > 0 && !whole) problems.add('a curve is a whole circle, drawn as two half arcs');
    arcs = [];
  };
  const arc = (radius: number, radiusY: number, toX: number, toY: number) => {
    if (radius !== radiusY || Math.hypot(toX - x, toY - y) !== 2 * radius) problems.add('a curve is a whole circle, drawn as two half arcs');
    const middleX = (x + toX) / 2;
    const middleY = (y + toY) / 2;
    inside(middleX - radius, middleY - radius, middleX + radius, middleY + radius);
    arcs.push([radius, x, y, toX, toY]);
    x = toX;
    y = toY;
  };
  /** Draws one command's numbers, already whole in count. `first` is false for the points after a move, which are lines. */
  const draw = (kind: string, numbers: readonly number[], relative: boolean, first: boolean) => {
    const [fromX, fromY] = relative ? [x, y] : [0, 0];
    const [a = 0, b = 0] = numbers;
    if (kind === 'A') arc(a, b, fromX + numbers[5]!, fromY + numbers[6]!);
    else if (kind === 'H') line(fromX + a, y);
    else if (kind === 'V') line(x, fromY + a);
    else if (kind === 'M' && first) {
      x = fromX + a;
      y = fromY + b;
      start = [x, y];
      inside(x, y);
    } else line(fromX + a, fromY + b);
  };
  for (const [, command = '', rest = ''] of d.matchAll(/([MmLlHhVvAaZz])([^A-Za-z]*)/g)) {
    const numbers = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (numbers.some((value) => !Number.isInteger(value))) problems.add('whole numbers only, on the grid');
    const kind = command.toUpperCase();
    if (kind !== 'A') closeArcs();
    if (kind === 'Z') {
      line(start[0]!, start[1]!);
      continue;
    }
    const step = { M: 2, L: 2, H: 1, V: 1, A: 7 }[kind]!;
    for (let at = 0; at + step <= numbers.length; at += step) draw(kind, numbers.slice(at, at + step), command !== kind, at === 0);
  }
  closeArcs();
  return [...problems];
}
