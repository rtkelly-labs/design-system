/** Bars over a height of 1, thinner and further apart as they come nearer. */
const BARS: { y: number; height: number }[] = [];
for (let y = 0.03; y < 1; y += BARS.at(-1)!.height + 0.008 + BARS.length * 0.002) {
  BARS.push({ y, height: Math.max(0.01, 0.061 - BARS.length * 0.0043) });
}

/** What `[clip-path:url(#water)]` cuts whatever wears it into. */
export function Water() {
  return (
    <svg className="absolute size-0">
      <clipPath id="water" clipPathUnits="objectBoundingBox">
        {BARS.map((bar) => <rect key={bar.y} width="1" {...bar} />)}
      </clipPath>
    </svg>
  );
}
