/** How far the outermost line turns, from the middle to where the page crops it. */
const TURN = 888;
/** The lines lie a third of a turn apart, and an arm fills the space between two of them. */
const THIRD = 120;
const STEP = 3;

/** A line of the spiral is as many units from the middle as it has turned in degrees. Line 0 is the outermost. */
function line(index: number): string[] {
  return Array.from({ length: (TURN - index * THIRD) / STEP + 1 }, (_, step) => {
    const out = step * STEP;
    const angle = ((out + index * THIRD - 18) * Math.PI) / 180;
    return `${(out * Math.sin(angle)).toFixed(1)} ${(-out * Math.cos(angle)).toFixed(1)}`;
  });
}

/** Three arms of one even width: out along one line, and back along the next one in. */
export const ARMS = [0, 1, 2].map((arm) => `M${[...line(arm), ...line(arm + 1).reverse()].join('L')}Z`);
