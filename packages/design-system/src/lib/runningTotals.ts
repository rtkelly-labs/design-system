/**
 * The total after each change. 0.1 and 0.2 less 0.3 is nothing, and not 0.00000000000000006: a total no larger than what
 * was lost in rounding is zero.
 */
export function runningTotals(changes: readonly number[]): number[] {
  let total = 0;
  let lost = 0;
  return changes.map((by) => {
    const sum = total + by;
    // What this addition left out, exactly (Knuth's two-sum), and how far a decimal may be from the number that stands for it.
    const added = sum - total;
    lost += Math.abs(total - (sum - added) + (by - added)) + (Number.isInteger(by) ? 0 : Number.EPSILON * Math.abs(by));
    total = Math.abs(sum) <= lost ? 0 : sum;
    if (total !== sum) lost = 0;
    return total;
  });
}
