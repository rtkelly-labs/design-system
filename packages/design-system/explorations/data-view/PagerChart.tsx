import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Weight } from '../../src/lib/theme';
import { Strips } from '../charts/Strips';
import type { Stretch, Strip } from '../charts/Strips';
import type { Shape } from './shape';

export type { Stretch };

export interface PagerChartProps {
  shape: Shape;
  page: number;
  totalPages: number;
  weight?: Weight;
  label: string;
  onPageChange: (page: number) => void;
  /** The page under the pointer while it is dragged, before the page turns. */
  onDraft?: (page: number | null) => void;
  /** The page under a resting pointer. */
  onOver?: (page: number | null) => void;
  /** A run of bins to set against the others. */
  stretch?: Stretch | null;
  onStretch?: (stretch: Stretch | null) => void;
  /** Beside the chart: the page figure, and the buttons. */
  before?: ReactNode;
  after?: ReactNode;
}

/** `Strips` with a page as the thing that moves. The first row is what the rows are in order of, and the others are what changes with it. */
export function PagerChart({ shape, page, totalPages, weight, label, onPageChange, onDraft, onOver, stretch, onStretch, before, after }: PagerChartProps) {
  const { main, lanes } = shape;
  const strips: Strip[] = [
    { key: 'main', label: before, aside: after ?? (before ? <span /> : undefined), tall: true, ...(main.kind === 'bars' ? { kind: 'bars', values: main.heights } : { kind: 'spans', spans: main.blocks }) },
    ...lanes.map((lane): Strip => ({
      key: lane.key, kind: 'bars', values: lane.points, top: lane.top, say: lane.say, name: [lane.field, lane.value].filter(Boolean).join(' '),
      label: <><span className="text-content-secondary">{lane.field}</span>{lane.value && <> <b className="font-semibold">{lane.value}</b></>}</>,
    })),
  ];
  return (
    <Strips
      label={label} weight={weight} bins={shape.bins.map((b) => ({ ...b, name: shape.rowSays(b.from) }))} ticks={shape.ticks} strips={strips}
      mover={{
        value: page, max: totalPages, onMove: onPageChange, onDraft, valueAt: shape.pageAt, extent: shape.extent, fills: shape.across === 'pages' && main.kind === 'bars',
        text: (p) => [`Page ${p} of ${totalPages}`, shape.landmark(p) && `from ${shape.landmark(p)}`].filter(Boolean).join(', '),
      }}
      onReading={(_, x) => onOver?.(x === null ? null : shape.pageAt(x))} stretch={stretch} onStretch={onStretch}
    />
  );
}

/** A chart by itself, with a place of its own to be at. */
export function PagerSpecimen({ shape, pages, start, label }: { shape: Shape; pages: number; start: number; label: string }) {
  const [page, setPage] = useState(start);
  const [near, setNear] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <PagerChart shape={shape} page={page} totalPages={pages} label={label} onPageChange={setPage} onDraft={setNear} onOver={setNear} />
      <ChartNote shape={shape} page={near} />
    </div>
  );
}

/** What a bar means, or where the page under the pointer starts. */
export function ChartNote({ shape, page }: { shape: Shape; page: number | null }) {
  const from = page !== null && shape.landmark(page);
  return <p className="text-sm text-content-secondary tabular-nums">{page === null ? shape.says : `Page ${page}${from ? `, from ${from}` : ''}`}</p>;
}
