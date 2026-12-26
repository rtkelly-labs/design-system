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
  for (const [, command = '', rest = ''] of d.matchAll(/([MmLlHhVvAaZz])([^A-Za-z]*)/g)) {
    const numbers = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (numbers.some((value) => !Number.isInteger(value))) problems.add('whole numbers only, on the grid');
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    if (kind !== 'A') closeArcs();
    if (kind === 'Z') {
      line(start[0]!, start[1]!);
      continue;
    }
    const step = { M: 2, L: 2, H: 1, V: 1, A: 7 }[kind]!;
    for (let at = 0; at + step <= numbers.length; at += step) {
      const [a = 0, b = 0] = numbers.slice(at);
      if (kind === 'M' && at === 0) {
        x = relative ? x + a : a;
        y = relative ? y + b : b;
        start = [x, y];
        inside(x, y);
      } else if (kind === 'M' || kind === 'L') line(relative ? x + a : a, relative ? y + b : b);
      else if (kind === 'H') line(relative ? x + a : a, y);
      else if (kind === 'V') line(x, relative ? y + a : a);
      else {
        const toX = (relative ? x : 0) + numbers[at + 5]!;
        const toY = (relative ? y : 0) + numbers[at + 6]!;
        if (a !== b || Math.hypot(toX - x, toY - y) !== 2 * a) problems.add('a curve is a whole circle, drawn as two half arcs');
        inside((x + toX) / 2 - a, (y + toY) / 2 - a, (x + toX) / 2 + a, (y + toY) / 2 + a);
        arcs.push([a, x, y, toX, toY]);
        x = toX;
        y = toY;
      }
    }
  }
  closeArcs();
  return [...problems];
}
