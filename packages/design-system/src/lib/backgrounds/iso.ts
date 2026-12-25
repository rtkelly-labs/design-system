/** The one solid the isometric backgrounds stack. */

import { polygon } from './kit';
import type { Pen } from './types';

export interface IsoCell {
  halfWidth: number;
  halfHeight: number;
  /** How tall a cube of height 1 is. */
  unit: number;
}

export const isoCell = (width: number): IsoCell => ({
  halfWidth: width / 2,
  halfHeight: width * 0.29,
  unit: width * 0.62,
});

export interface CubeInk {
  faceTone: number;
  faceTint: number;
  capTone: number;
  capAlpha: number;
  edgeTone: number;
  edgeAlpha: number;
  edgeWidth: number;
}

/** A cube standing on `x, y`, its near corner. Opaque, so draw the far ones first. */
export function cube(pen: Pen, cell: IsoCell, x: number, y: number, height: number, ink: CubeInk): void {
  const { halfWidth: w, halfHeight: h } = cell;
  const top = y - height;
  const body = pen.face(ink.faceTone, ink.faceTint);
  polygon(body, [x - w, y - h, x, y, x + w, y - h, x + w, top - h, x, top, x - w, top - h]);
  const cap = [x, top, x + w, top - h, x, top - h * 2, x - w, top - h];
  polygon(pen.fill(ink.capTone, ink.capAlpha), cap);
  const edge = pen.stroke(ink.edgeTone, ink.edgeAlpha, ink.edgeWidth);
  polygon(edge, cap);
  edge.moveTo(x, top);
  edge.lineTo(x, y);
}
