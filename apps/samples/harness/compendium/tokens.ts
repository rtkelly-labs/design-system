/**
 * Decomposing a computed colour into design-system tokens. Pure, so it is tested
 * here and shipped into the page as source (`inventory.ts` passes `decomposeColour`
 * to the browser): it must not close over anything outside its own body.
 */

export type Lab = [number, number, number];

/** One distinct opaque token value in a Level scope, with every token name that renders it. */
export interface TokenValue {
  lab: Lab;
  names: string[];
}

/**
 * What a colour is made of, as token roles:
 * - a translucent colour whose hue equals a token: `name/<alpha %>` (Tailwind's `/25`);
 * - an opaque colour on the oklab line between two token values, at a whole
 *   percentage within 0.15 of a point, with at least one end a hue token: `a <p>% b`;
 * - otherwise `[]`.
 * The hue-end rule keeps a hard-coded grey from reading as a mix of ink and paper.
 */
export function decomposeColour(lab: Lab, alpha: number, values: readonly TokenValue[]): string[] {
  const TOL = 0.002;
  const HUE = /^(accent|intent|delta|status|palette)-/;
  const near = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < TOL;
  if (alpha < 1) {
    const pct = Math.round(alpha * 100);
    return values.filter((v) => near(v.lab, lab)).flatMap((v) => v.names.map((n) => `${n}/${pct}`));
  }
  const out: string[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const A = values[i]!;
    if (!A.names.some((n) => HUE.test(n))) continue;
    for (let j = 0; j < values.length; j += 1) {
      if (i === j) continue;
      const B = values[j]!;
      const d: Lab = [A.lab[0] - B.lab[0], A.lab[1] - B.lab[1], A.lab[2] - B.lab[2]];
      const len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      if (len < 1e-6) continue;
      const p = ((lab[0] - B.lab[0]) * d[0] + (lab[1] - B.lab[1]) * d[1] + (lab[2] - B.lab[2]) * d[2]) / len;
      if (p <= 0 || p >= 1) continue;
      const pct = Math.round(p * 100);
      if (pct === 0 || pct === 100 || Math.abs(p * 100 - pct) > 0.15) continue;
      const mixed: Lab = [B.lab[0] + p * d[0], B.lab[1] + p * d[1], B.lab[2] + p * d[2]];
      if (!near(mixed, lab)) continue;
      // Role names before raw ones: `surface-raised` reads as authored, `fixed-white` does not.
      const raw = (n: string) => Number(/^(fixed|palette)-/.test(n));
      const names = (v: TokenValue) => [...v.names].sort((x, y) => raw(x) - raw(y));
      for (const a of names(A)) for (const b of names(B)) out.push(`${a} ${pct}% ${b}`);
    }
  }
  return out.slice(0, 48);
}
