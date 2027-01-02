import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { cn } from '../../lib/recipe';
import type { Weight } from '../../lib/theme';
import { Plot, reach } from './Plot';
import type { PlotData } from './Plot';
import type { Bin, Middle, Tick } from './measure';

/** One row: a name, a drawing, and what it says at the place being read. */
export type Strip = PlotData & {
  key: string;
  label?: ReactNode;
  /** The label in words, when it is not text. */
  name?: string;
  /** Puts a value into words. */
  say?: (value: number) => string;
  /** Beside the drawing while nothing is being read: a total, or a typical value. */
  summary?: ReactNode;
  /** In place of the value: a control. */
  aside?: ReactNode;
  tall?: boolean;
  /** The top of its scale. Left out, it fits its own values. */
  top?: number;
};

export interface Stretch { from: number; to: number }

/** Something that has a place on the axis and can be moved along it: a page, a frame, a moment. */
export interface Mover {
  value: number;
  max: number;
  onMove: (value: number) => void;
  /** Called while it is being dragged, and with null once it is let go. */
  onDraft?: (value: number | null) => void;
  valueAt: (x: number) => number;
  /** The part of the axis it covers. */
  extent: (value: number) => readonly [number, number];
  /** Set when each bar stands for whole steps of it, so the bar itself is lit. Otherwise its extent is drawn over the row. */
  fills?: boolean;
  /** What it is, for a screen reader: `Page 3 of 12`. */
  text: (value: number) => string;
}

export interface StripsProps {
  label: string;
  bins: readonly Bin[];
  strips: readonly Strip[];
  ticks?: readonly Tick[];
  /** Lines across every row, with a name: a target, the median, a release. */
  marks?: readonly Tick[];
  /** `shared` puts every row on one scale, to compare them with each other. */
  scale?: 'own' | 'shared';
  /** Dragging the first row moves this. */
  mover?: Mover;
  /** Dragging marks a stretch: on the rows below the first when there is a mover, and on any row when there is not. */
  stretch?: Stretch | null;
  onStretch?: (stretch: Stretch | null) => void;
  /** The place being read, from 0 to 1. */
  onReading?: (x: number | null) => void;
  weight?: Weight;
}

const at = (x: number) => `${x * 100}%`;
const nearEnd = (tick: Tick | undefined) => tick !== undefined && tick.x > 0.8;
const binAt = (bins: readonly Bin[], x: number) => Math.max(0, bins.findIndex((b) => x < b.x1));

/** What a row says at one part of the axis. */
export function valueText(strip: Strip, bin: Bin, index: number): string {
  const say = strip.say ?? String;
  if (strip.kind === 'events') return strip.marks.filter((m) => m.x >= bin.x0 && m.x < bin.x1).map((m) => m.label).join(', ') || 'None';
  if (strip.kind === 'spans') { const x = (bin.x0 + bin.x1) / 2; return strip.spans.find((s) => x >= s.x0 && x < s.x1)?.label ?? 'None'; }
  const value: number | Middle | undefined = strip.values[index];
  if (value === undefined) return '–';
  if (typeof value !== 'number') return `${say(value.mid)}, ${say(value.low)} to ${say(value.high)}`;
  const against = strip.kind === 'bars' ? strip.against?.[index] : undefined;
  return against === undefined ? say(value) : `${say(value)} against ${say(against)}`;
}

/**
 * Several measures drawn along one axis, so a place on one is the same place on all of them. Point at it to
 * read every row there. It can also move something along the axis, mark a stretch, or both.
 *
 * One slider covers all of it from the keyboard: it moves the mover, or else the place being read. Enter
 * marks a stretch where it is, and the ends of a stretch are sliders too. Escape takes the stretch away.
 */
export function Strips({ label, bins, strips, ticks = [], marks = [], scale = 'own', mover, stretch, onStretch, onReading, weight = 'quiet' }: StripsProps) {
  const strong = weight === 'strong';
  const help = useId();
  const plot = useRef<HTMLDivElement>(null);
  const [draft, setDraftState] = useState<number | null>(null);
  const [over, setOverState] = useState<number | null>(null);
  const [keyed, setKeyed] = useState<number | null>(null);
  const grip = useRef<{ kind: 'move' | 'stretch' | 'edge'; anchor: number; moved: boolean } | null>(null);
  if (bins.length === 0) return null;

  const setDraft = (to: number | null) => { setDraftState(to); mover?.onDraft?.(to); };
  const setOver = (to: number | null) => { if (to === null && over === null) return; setOverState(to); onReading?.(to); };
  const shown = draft ?? mover?.value ?? 0;
  const extent = mover?.extent(shown);
  const read = over !== null ? binAt(bins, over) : keyed ?? undefined;
  const lit = read ?? (extent && binAt(bins, extent[0] + 1e-9));
  const holds = mover?.fills === true;

  // The keyboard takes over from a pointer that is only resting there. Moving the pointer takes it back.
  const byKey = () => setOver(null);
  const place = (e: PointerEvent) => { const r = plot.current!.getBoundingClientRect(); return Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width)); };
  const settle = (to = draft) => { setDraft(null); if (to !== null && to !== mover?.value) mover?.onMove(to); };
  const grab = (kind: 'move' | 'stretch') => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const x = place(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { kind, anchor: binAt(bins, x), moved: false };
    if (kind === 'move') setDraft(mover!.valueAt(x));
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const x = place(e);
    const held = grip.current;
    if (!held) { if (e.pointerType === 'mouse') setOver(x); return; }
    setOver(null);
    if (held.kind === 'move') { setDraft(mover!.valueAt(x)); return; }
    const bin = binAt(bins, x);
    if (bin !== held.anchor || held.kind === 'edge') held.moved = true;
    if (held.moved) onStretch?.({ from: Math.min(held.anchor, bin), to: Math.max(held.anchor, bin) });
  };
  const drop = (e: PointerEvent<HTMLElement>) => {
    const held = grip.current;
    grip.current = null;
    if (held?.kind === 'move') settle(mover!.valueAt(place(e)));
    // A press that did not travel means "here": it moves what can be moved, and otherwise marks one part.
    else if (held?.kind === 'stretch' && !held.moved) { if (mover) mover.onMove(mover.valueAt(place(e))); else onStretch?.({ from: held.anchor, to: held.anchor }); }
  };
  const cancel = () => { grip.current = null; setDraft(null); };
  const watch = { onPointerMove: move, onPointerUp: drop, onPointerCancel: cancel, onPointerLeave: () => setOver(null) };

  const nudge = (edge: 'from' | 'to') => (e: KeyboardEvent) => {
    // The end being held goes away with the stretch, so focus goes back to the slider that marked it.
    if (e.key === 'Escape') { onStretch?.(null); plot.current?.querySelector('input')?.focus(); return; }
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!stretch || by === undefined) return;
    e.preventDefault();
    const to = stretch[edge] + by;
    if (edge === 'from' ? to < 0 || to > stretch.to : to >= bins.length || to < stretch.from) return;
    onStretch?.({ ...stretch, [edge]: to });
  };
  const press = (e: KeyboardEvent) => {
    if (!onStretch) return;
    if (e.key === 'Escape' && stretch) { e.preventDefault(); onStretch(null); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onStretch({ from: lit ?? 0, to: lit ?? 0 });
  };
  const drags = (i: number) => (mover && i === 0 ? 'move' : onStretch ? 'stretch' : mover ? 'move' : undefined);
  // The row whose ends can be reached by Tab. When the only row moves something, it has them too.
  const firstMarked = Math.max(0, strips.findIndex((_, i) => drags(i) === 'stretch'));
  const edge = (which: 'from' | 'to', main: boolean) => {
    const slider = main && {
      role: 'slider', tabIndex: 0, 'aria-label': which === 'from' ? 'Start of the stretch' : 'End of the stretch', 'aria-valuemin': 1, 'aria-valuemax': bins.length,
      'aria-valuenow': stretch![which] + 1, 'aria-valuetext': bins[stretch![which]]!.name, onKeyDown: nudge(which),
    };
    return (
      <div
        {...slider} aria-hidden={main ? undefined : true}
        onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); grip.current = { kind: 'edge', anchor: stretch![which === 'from' ? 'to' : 'from'], moved: true }; }}
        className={cn('absolute inset-y-0 z-10 flex w-6 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center before:absolute before:inset-y-0 before:w-0.5 before:bg-content-primary', main && 'after:relative after:h-5 after:w-2 after:bg-content-primary')}
        style={{ left: at(which === 'from' ? bins[stretch!.from]!.x0 : bins[stretch!.to]!.x1) }}
      />
    );
  };

  const reaches = strips.map((s) => { const [low, high] = reach(s); return [low, s.top ?? high] as const; });
  const shared = scale === 'shared' ? ([Math.min(...reaches.map((r) => r[0])), Math.max(...reaches.map((r) => r[1]))] as const) : undefined;
  const bare = strips.every((s) => s.label === undefined && s.aside === undefined);
  // As wide as the longest thing a row can say, so the drawings hold still while it is read.
  const widest = Math.max(...strips.map((s) => (s.aside ? 0 : Math.max(...bins.map((b, i) => valueText(s, b, i).length)))));
  const readable = !mover && strips.some((s) => s.label !== undefined || s.name !== undefined);
  const told = (i: number) => [bins[i]!.name, ...strips.map((s) => `${s.name ?? (typeof s.label === 'string' ? s.label : '')} ${valueText(s, bins[i]!, i)}`.trim())].filter(Boolean).join(', ');

  return (
    <div dir="ltr" role="group" aria-label={label} className={cn('@container w-full font-sans', !strong && 'text-sm')}>
      <div className={cn('grid grid-cols-[minmax(0,1fr)_auto]', bare ? undefined : '@2xl:grid-cols-[minmax(7rem,auto)_minmax(0,1fr)_auto]', strong ? 'gap-x-6' : 'gap-x-4')}>
        {marks.length > 0 && (
          <div aria-hidden="true" className={cn('relative col-span-2 h-5 text-xs leading-5 whitespace-nowrap', !bare && '@2xl:col-span-1 @2xl:col-start-2')}>
            {marks.map((m) => <span key={m.label} className={cn('absolute font-semibold', m.x > 0.75 ? '-translate-x-full pr-1' : 'pl-1')} style={{ left: at(m.x) }}>{m.label}</span>)}
          </div>
        )}
        {strips.map((strip, i) => {
          const { key, ...drawing } = strip;
          const drag = drags(i);
          const first = i === 0;
          const [low, high] = shared ?? reaches[i]!;
          // Level with the drawing, rather than with the ticks under it.
          const level = first && ticks.length > 0 ? (strips.length > 1 ? '@2xl:pb-7' : '@2xl:pb-5') : strip.tall && '@2xl:pb-0';
          const quietValue = read === undefined && !mover && strip.summary !== undefined;
          return (
            <div key={key} className="col-span-full grid grid-cols-subgrid">
              {!bare && (
                <>
                  <div className={cn('min-w-0 self-end @2xl:whitespace-nowrap', !first && 'mt-1.5 @2xl:mt-0', strip.tall ? (strong ? 'pb-3' : 'pb-1') : 'text-sm @2xl:leading-7', level)}>{strip.label}</div>
                  <div className={cn('self-end text-right @2xl:order-last @2xl:text-left', strip.tall ? (strong ? 'pb-3' : 'pb-1') : 'text-sm @2xl:leading-7', level)} style={strip.aside ? undefined : { minWidth: `${Math.min(28, widest)}ch` }}>
                    {strip.aside ?? (
                      // Both are always there, so the column is as wide as the wider one.
                      <span className="grid *:[grid-area:1/1]">
                        {!mover && strip.summary !== undefined && <span className={cn('text-content-secondary', !quietValue && 'invisible')}>{strip.summary}</span>}
                        <b className={cn('font-semibold tabular-nums', quietValue && 'invisible')}>{lit === undefined ? '' : strip.kind === 'events' && valueText(strip, bins[lit]!, lit) === 'None' ? '–' : valueText(strip, bins[lit]!, lit)}</b>
                      </span>
                    )}
                  </div>
                </>
              )}
              <div className={cn('col-span-2 min-w-0', !bare && '@2xl:col-span-1')}>
                <div
                  ref={first ? plot : undefined} data-chart={first ? 'main' : 'lanes'} data-lane={key}
                  onPointerDown={drag && grab(drag)} {...watch}
                  className={cn(
                    'relative touch-pan-y touch-pinch-zoom select-none', drag === 'move' ? 'cursor-ew-resize' : drag === 'stretch' ? 'cursor-crosshair' : undefined,
                    strip.tall ? (strong ? 'h-16 border-b-2 border-edge-strong' : 'h-9 border-b border-edge-strong') : 'h-7 border-b border-edge-default pt-1.5',
                    first && 'has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-4 has-[input:focus-visible]:outline-accent-primary',
                  )}
                >
                  {lit !== undefined && !first && <span className="pointer-events-none absolute inset-y-0 min-w-0.5 bg-accent-primary/20" style={{ left: at(bins[lit]!.x0), width: at(bins[lit]!.x1 - bins[lit]!.x0) }} />}
                  <div className="pointer-events-none relative size-full"><Plot {...drawing} bins={bins} domain={[low, high]} lit={first && mover && !holds && over === null ? undefined : lit} floor={first && holds ? 0.1 : 0} /></div>
                  {first && extent && !holds && <span className={cn('absolute bottom-0 min-w-1 bg-accent-primary', strip.kind === 'spans' ? 'top-6' : 'top-0')} style={{ left: `min(${at(extent[0])}, calc(100% - 4px))`, width: at(Math.max(0, extent[1] - extent[0])) }} />}
                  {marks.map((m) => <span key={m.label} className="pointer-events-none absolute inset-y-0 w-px bg-content-primary" style={{ left: at(m.x) }} />)}
                  {stretch && (
                    <>
                      <span className="pointer-events-none absolute inset-y-0 left-0 bg-surface-base/75" style={{ width: at(bins[stretch.from]!.x0) }} />
                      <span className="pointer-events-none absolute inset-y-0 right-0 bg-surface-base/75" style={{ width: at(1 - bins[stretch.to]!.x1) }} />
                    </>
                  )}
                  {over !== null && <span className="pointer-events-none absolute inset-y-0 w-px bg-content-primary" style={{ left: at(over) }} />}
                  {first && mover && (
                    <input
                      type="range" min={1} max={mover.max} value={shown} aria-label={label} aria-valuetext={mover.text(shown)}
                      onChange={(e) => { byKey(); setDraft(Number(e.target.value)); }} onKeyDown={press} onKeyUp={() => settle()} onBlur={() => settle()} aria-describedby={onStretch && help}
                      className="pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0"
                    />
                  )}
                  {first && readable && (
                    <input
                      type="range" min={0} max={bins.length - 1} value={read ?? 0} aria-label={`Read ${label}`} aria-valuetext={told(read ?? 0)}
                      onChange={(e) => { const to = Number(e.target.value); byKey(); setKeyed(to); onReading?.((bins[to]!.x0 + bins[to]!.x1) / 2); }}
                      onFocus={() => setKeyed(read ?? 0)} onBlur={() => { setKeyed(null); onReading?.(null); }} onKeyDown={press} aria-describedby={onStretch && help}
                      className="pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0"
                    />
                  )}
                  {/* After the sliders above, so Tab goes on from marking a stretch to its ends. */}
                  {stretch && onStretch && (drag === 'stretch' || i === firstMarked) && <>{edge('from', i === firstMarked)}{edge('to', i === firstMarked)}</>}
                </div>
                {first && ticks.length > 0 && (
                  <div aria-hidden="true" className={cn('relative h-5 text-xs leading-5 whitespace-nowrap text-content-secondary tabular-nums', strips.length > 1 && 'mb-2')}>
                    {/* On a narrow chart one near the end stands before its line, and on the narrowest it takes the room of the one before. */}
                    {ticks.map((t, k) => <span key={t.x} className={cn('absolute border-l border-edge-default pl-1', k % 2 === 1 && 'hidden @md:inline', k > 0 && nearEnd(ticks[k + 2]) && '@max-xs:hidden', nearEnd(t) && '@max-md:-translate-x-full @max-md:border-r @max-md:border-l-0 @max-md:pr-1 @max-md:pl-0')} style={{ left: at(t.x) }}>{t.label}</span>)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {onStretch && <p id={help} hidden>Press Enter to mark a stretch here, then Tab to move its ends. Escape clears it.</p>}
    </div>
  );
}
