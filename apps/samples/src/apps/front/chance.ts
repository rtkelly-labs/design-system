/** The same chance every time: a number from 0 to 1 for the `k`th thing on a line. */
export function chance(line: number, k: number): number {
  const value = Math.sin(line * 12.9898 + k * 78.233) * 43758.5453;
  return value - Math.floor(value);
}
