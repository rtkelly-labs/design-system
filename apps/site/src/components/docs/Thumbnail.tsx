/**
 * A small drawing of what a component looks like, for the catalogue.
 *
 * It is a drawing and not a render: at this size a real component is unreadable, and what tells two
 * apart is their shape. So each is a few strokes in the system's own roles, and follows the theme.
 *
 * One entry per catalogue name. Each value is SVG path data for one kind of mark, on a 104 by 78
 * grid. `text` and `name` are thick strokes that stand for words. A section is drawn whole or not at
 * all, and `Thumbnail` throws on a name the catalogue does not have.
 */

import { CATALOGUE } from '@/lib/docs-data';

/** In the order they are painted. */
const MARKS = {
  fill: 'fill-edge-default stroke-none',
  tint: 'fill-edge-default stroke-none opacity-40',
  box: 'fill-surface-raised stroke-edge-strong [stroke-width:1.5]',
  line: 'fill-none stroke-edge-default [stroke-width:1.5]',
  text: 'fill-none stroke-edge-default [stroke-width:3]',
  name: 'fill-none stroke-content-primary [stroke-width:4]',
  accent: 'fill-none stroke-accent-primary [stroke-width:2.5]',
  accentFill: 'fill-accent-primary stroke-none',
  danger: 'fill-none stroke-intent-danger [stroke-width:2.5]',
  dangerFill: 'fill-intent-danger stroke-none',
} as const;

type Drawing = Partial<Record<keyof typeof MARKS, string>>;

const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const boxes = (...rects: [number, number, number, number][]) => rects.map((rect) => box(...rect)).join('');
/** The rim of a circle with a gap between one group and the next. */
const RIM = 'M52 8A31 31 0 0 1 81 28M83 36A31 31 0 0 1 58 69.500M50 70A31 31 0 0 1 21 42M21.500 34A31 31 0 0 1 45 8.800';

const DRAWINGS: Readonly<Record<string, Drawing>> = {
  AlertList: { box: boxes([8, 8, 88, 62]), line: 'M8 29H96M8 49H96', dangerFill: box(8, 8, 5, 21), fill: box(8, 29, 5, 41), name: 'M20 18H48M20 39H56M20 59H44', text: 'M72 18H88M72 39H88M72 59H88' },
  BarChart: { line: 'M10 68H96', fill: boxes([16, 40, 12, 28], [33, 26, 12, 42], [67, 34, 12, 34], [84, 48, 8, 20]), accentFill: box(50, 12, 12, 56) },
  BulletChart: { tint: boxes([8, 14, 88, 18], [8, 46, 88, 18]), fill: boxes([8, 14, 56, 18], [8, 46, 62, 18]), accentFill: boxes([8, 20, 66, 6], [8, 52, 40, 6]), name: 'M80 13V33M72 45V65' },
  ChartTooltip: { line: 'M8 62L26 46L44 54L62 30L96 40M62 30V72', accentFill: box(59, 27, 6, 6), box: box(20, 6, 34, 30), name: 'M26 14H40', text: 'M26 22H48M26 29H44' },
  DataTable: { fill: box(8, 10, 88, 13), box: 'M8 10H96V68H8Z', line: 'M8 23H96M8 38H96M8 53H96M40 10V68M68 10V68', name: 'M14 17H30M46 17H58M74 17H86', text: 'M14 31H34M46 31H60M74 31H88M14 46H28M46 46H62M74 46H84M14 61H32M46 61H56M74 61H88' },
  DependencyCircle: { line: 'M58 11Q52 39 79 30M80 44Q52 39 62 66M30 60Q52 39 23 34M34 17Q52 39 44 67M26 28Q52 39 76 53', accent: 'M24 46Q52 39 77 25', name: RIM },
  FilterBar: { box: boxes([8, 28, 88, 22], [14, 33, 28, 12]), accent: box(14, 33, 28, 12), text: 'M19 39H36M50 39H62M68 39H86' },
  IdChip: { box: boxes([14, 28, 76, 22]), line: 'M70 28V50M76 36H82V44H76ZM79 36V33H85V41H82', name: 'M21 39H62' },
  IncidentTimeline: { line: 'M20 8V70', dangerFill: box(15, 11, 10, 10), fill: boxes([15, 34, 10, 10], [15, 57, 10, 10]), name: 'M34 13H62M34 36H56M34 59H66', text: 'M34 21H88M34 44H80M34 67H84' },
  LatencyHeatmap: { tint: boxes([10, 10, 14, 14], [24, 24, 14, 14], [38, 10, 14, 14], [66, 24, 14, 14], [80, 10, 14, 14], [10, 52, 14, 14], [52, 24, 14, 14], [80, 38, 14, 14]), fill: boxes([10, 38, 14, 14], [24, 52, 14, 14], [38, 38, 14, 14], [52, 52, 14, 14], [66, 52, 14, 14], [80, 52, 14, 14]), accentFill: boxes([24, 38, 14, 14], [38, 52, 14, 14], [66, 38, 14, 14]) },
  LatencyHistogram: { fill: boxes([10, 52, 9, 16], [21, 30, 9, 38], [32, 14, 9, 54], [43, 24, 9, 44], [54, 42, 9, 26], [65, 54, 9, 14], [76, 60, 9, 8], [87, 64, 9, 4]), line: 'M8 68H98', accent: 'M70 10V68' },
  LogViewer: { box: box(8, 8, 88, 62), text: 'M14 17H28M34 17H84M14 27H28M34 27H70M14 47H28M34 47H88M14 57H28M34 57H64', danger: 'M14 37H28M34 37H78' },
  Pipeline: { line: 'M26 39H40M54 39H62V20H70M62 39V58H70', box: boxes([10, 31, 16, 16], [40, 31, 16, 16], [72, 12, 20, 16], [72, 50, 20, 16]), accent: box(72, 12, 20, 16), name: 'M15 39H21M45 39H51M77 20H87M77 58H87' },
  RunTree: { line: 'M14 18V62M14 34H24M30 40V50H40M14 62H24', box: boxes([9, 8, 10, 10], [24, 29, 10, 10], [40, 45, 10, 10], [24, 57, 10, 10]), name: 'M26 13H60M41 34H70', text: 'M57 50H84M41 62H64M80 13H94M80 34H94' },
  ServiceMap: { line: 'M32 39H40V20H66M40 39V58H66M68 20H72M68 58H72', box: boxes([6, 29, 26, 20], [70, 10, 28, 20], [70, 48, 28, 20]), fill: 'M70 20l-7 -4v8zM70 58l-7 -4v8z', name: 'M12 39H25M76 20H90', danger: box(70, 48, 28, 20), text: 'M76 58H92' },
  Sparkline: { line: 'M8 60H96', accent: 'M8 50L20 44L32 52L44 30L56 36L68 20L80 26L94 12', accentFill: box(91, 9, 7, 7) },
  StatCard: { box: box(14, 12, 76, 54), text: 'M22 22H50M22 57H44', name: 'M22 36H58M22 40H58', accent: 'M54 58L62 52L70 55L82 46' },
  Terminal: { box: box(8, 10, 88, 58), fill: box(8, 10, 88, 11), accent: 'M15 31L20 35L15 39', name: 'M26 35H56', text: 'M15 47H74M15 56H60', accentFill: box(66, 53, 5, 8) },
  TimeRangePicker: { box: boxes([8, 10, 88, 16], [8, 30, 88, 38]), name: 'M15 18H54', line: 'M84 15L88 20L92 15', accentFill: box(8, 40, 88, 10), text: 'M15 36H46M15 57H50M15 64H40' },
  TimeSeriesChart: { line: 'M10 8V68H96M10 28H96M10 48H96', text: 'M10 56C24 52 30 58 44 50S70 44 96 46', accent: 'M10 44C24 40 32 20 46 26S72 38 96 14' },
  ToolCall: { box: box(8, 14, 88, 50), line: 'M8 30H96M16 19L20 22L16 25', name: 'M27 22H58', text: 'M16 40H80M16 48H64M16 56H72', accentFill: box(82, 19, 7, 7) },
  TraceViewer: { box: boxes([8, 8, 88, 62]), line: 'M66 8V70M8 20H66', name: 'M14 14H36M72 16H86', fill: boxes([14, 26, 44, 6], [30, 48, 20, 6]), accentFill: box(22, 37, 26, 6), text: 'M36 61H56M72 26H90M72 34H86M72 42H90' },
  TraceWaterfall: { line: 'M34 8V70', text: 'M8 15H28M12 28H28M16 41H28M16 54H28M12 67H28', fill: boxes([38, 11, 58, 8], [42, 24, 30, 8], [60, 50, 12, 8], [76, 63, 18, 8]), accentFill: box(46, 37, 20, 8) },
};

const unknown = Object.keys(DRAWINGS).filter((name) => !CATALOGUE.some((entry) => entry.name === name));
if (unknown.length) throw new Error(`Thumbnail draws ${unknown.join(', ')}, which the catalogue does not have`);

/** The drawing of a catalogue entry, or nothing if it has none yet. */
export function Thumbnail({ name }: { name: string }) {
  const drawing = DRAWINGS[name];
  if (!drawing) return null;
  return (
    <svg viewBox="0 0 104 78" width={104} height={78} aria-hidden="true" className="shrink-0 border border-edge-subtle bg-surface-base">
      {(Object.keys(MARKS) as (keyof typeof MARKS)[]).map((mark) => (drawing[mark] ? <path key={mark} d={drawing[mark]} className={MARKS[mark]} /> : null))}
    </svg>
  );
}

/** Whether every entry of a section is drawn, so that a section never has gaps. */
export const isDrawn = (names: readonly string[]) => names.every((name) => name in DRAWINGS);
