'use client';

/**
 * Calendar: week, day, month and agenda views over seeded events.
 *
 * Built only from `@umbound/design-system`: Tabs for the view switch,
 * Popover for event detail, Modal for create, Menu for options and actions,
 * Checkbox for calendar visibility. Everything temporal (the time grid, overlap
 * columns, the now marker, all-day lanes, the month grid, the mini navigator)
 * is composed here from divs, because the package has no calendar primitive.
 * Calendar colours are roles, with a dashed edge for the quiet one. An event's
 * accessible name and its popover say which calendar it is in.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState, type RefAttributes } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import {
  Button,
  ButtonGroup,
  Checkbox,
  ChevronLeftIcon,
  ChevronRightIcon,
  InlineAction,
  Input,
  Menu,
  MenuItem,
  MenuSeparator,
  Modal,
  MoreIcon,
  Popover,
  Select,
  useReaderTextBoost,
  Tabs,
  TabsList,
  TabsTab,
  useReaderDensity,
} from '@umbound/design-system';
import type { ReaderDensity } from '@umbound/design-system';
import { flushSync } from 'react-dom';
import { MONTHS } from '../../constants/calendar';
import { shown, useBar } from '../../samples/useDesktop';
import { reveal, useLinkedItem } from '../../samples/useLinkedItem';
import { STRIP, StripArrows, useScrollCue } from '../scroll-cue';
import {
  CALENDARS,
  MIN_DAY,
  NOW_MIN,
  SEED_EVENTS,
  TODAY,
  WEEKDAYS,
  blockBox,
  dayWidths,
  dayLabel,
  eventsOnDay,
  hhmm,
  isoDay,
  layoutDay,
  layoutLanes,
  monthLabel,
  parseHhmm,
  parseIsoDay,
  parts,
  rangeLabel,
  startOfWeek,
  weekdayOf,
  whenLabel,
  dayIndex,
  dateOf,
  dayOf,
} from './model';
import type { CalEvent, CalendarDef, CalendarId, CalendarRole } from './model';
import { DayPicker } from 'react-day-picker';

/* ---------- colour by role: literal classes so Tailwind can see them ---------- */

const ROLE: Record<CalendarRole, { block: string; bar: string; swatch: string; ink: string }> = {
  primary: {
    block: 'border-l-accent-primary bg-[color-mix(in_oklab,var(--ds-accent-primary)_16%,var(--ds-surface-raised))]',
    bar: 'border-l-accent-primary bg-[color-mix(in_oklab,var(--ds-accent-primary)_16%,var(--ds-surface-raised))] text-content-primary strong:border-l-0 strong:bg-accent-primary strong:text-content-inverse',
    swatch: 'bg-accent-primary',
    ink: 'text-accent-primary',
  },
  secondary: {
    block: 'border-l-accent-secondary bg-[color-mix(in_oklab,var(--ds-accent-secondary)_16%,var(--ds-surface-raised))]',
    bar: 'border-l-accent-secondary bg-[color-mix(in_oklab,var(--ds-accent-secondary)_16%,var(--ds-surface-raised))] text-content-primary strong:border-l-0 strong:bg-accent-secondary strong:text-content-inverse',
    swatch: 'bg-accent-secondary',
    ink: 'text-accent-secondary',
  },
  tertiary: {
    block: 'border-l-accent-tertiary bg-[color-mix(in_oklab,var(--ds-accent-tertiary)_16%,var(--ds-surface-raised))]',
    bar: 'border-l-accent-tertiary bg-[color-mix(in_oklab,var(--ds-accent-tertiary)_16%,var(--ds-surface-raised))] text-content-primary strong:border-l-0 strong:bg-accent-tertiary strong:text-content-inverse',
    swatch: 'bg-accent-tertiary',
    ink: 'text-accent-tertiary',
  },
  success: {
    block: 'border-l-intent-success bg-[color-mix(in_oklab,var(--ds-intent-success)_16%,var(--ds-surface-raised))]',
    bar: 'border-l-intent-success bg-[color-mix(in_oklab,var(--ds-intent-success)_16%,var(--ds-surface-raised))] text-content-primary strong:border-l-0 strong:bg-intent-success strong:text-content-inverse',
    swatch: 'bg-intent-success',
    ink: 'text-intent-success',
  },
  quiet: {
    block: 'border-l-accent-quiet bg-[color-mix(in_oklab,var(--ds-accent-quiet)_16%,var(--ds-surface-raised))] border-dashed',
    bar: 'border-l-accent-quiet bg-[color-mix(in_oklab,var(--ds-accent-quiet)_16%,var(--ds-surface-raised))] text-content-primary strong:border-l-0 strong:bg-accent-quiet strong:text-content-inverse',
    swatch: 'bg-accent-quiet',
    ink: 'text-accent-quiet',
  },
};
const calOf = (id: CalendarId): CalendarDef => CALENDARS.find((c) => c.id === id) as CalendarDef;

type View = 'week' | 'day' | 'month' | 'agenda';
/** An hour's height. Below 36 a meeting of half an hour cannot hold its title. */
const HOUR_PX: Record<ReaderDensity, number> = { compact: 36, standard: 36, roomy: 52 };
const GUTTER = 52;
/** One line of an event's label, before the reader's text size: `leading-4`. */
const LINE_PX = 16;
/** The part of a line under its letters, which a block may cut without losing any. */
const LINE_GAP = 4;
const MAX_LANES = 3;

/* ---------- the event surface: one button, three shapes ---------- */

interface EventButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ev: CalEvent;
  shape: 'block' | 'bar' | 'row';
  continuesLeft?: boolean;
  continuesRight?: boolean;
  /** Show the clock time before the title. */
  showTime?: boolean;
  /** Hide the label and keep only the coloured bar (narrow month cells). */
  glyphOnly?: boolean;
  /** How many whole lines of label a block has room for. */
  lines?: number;
}

function EventButton(
  { ref, ev, shape, continuesLeft, continuesRight, showTime, glyphOnly, lines = 1, className = '', style, ...rest }: EventButtonProps & RefAttributes<HTMLButtonElement>,
) {
  const cal = calOf(ev.cal);
  const role = ROLE[cal.role];
  const d0 = Math.floor(ev.s / MIN_DAY);
  const time = ev.allDay ? '' : hhmm(ev.s - d0 * MIN_DAY);
  const label = `${ev.title}, ${whenLabel(ev)}, ${cal.label} calendar`;
  const base =
    'block w-full min-w-0 cursor-pointer overflow-hidden text-left type-note leading-[calc(1rem+var(--ds-text-boost))] '
    + 'hover:shadow-hard-sm focus-visible:z-30';
  if (shape === 'bar') {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        data-event={ev.id}
        className={`${base} ${role.bar} ${continuesLeft ? '' : 'border-l-4'} h-[var(--lane)] truncate px-1 type-strong ${className}`}
        style={style}
        {...rest}
      >
        <span className={glyphOnly ? 'max-md:sr-only' : ''}>
          {continuesLeft ? <ChevronLeftIcon size="sm" /> : null}
          {ev.title}
          {continuesRight ? <ChevronRightIcon size="sm" className="ml-1" /> : null}
        </span>
      </button>
    );
  }
  if (shape === 'row') {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        data-event={ev.id}
        className={`${base} flex items-center gap-3 border border-l-4 border-edge-subtle px-3 py-2 text-content-primary ${role.block} ${className}`}
        style={style}
        {...rest}
      >
        <span className="w-24 shrink-0 text-content-secondary">{ev.allDay ? 'All day' : `${time} - ${hhmm(ev.e - Math.floor((ev.e - 1) / MIN_DAY) * MIN_DAY)}`}</span>
        <span className="min-w-0 flex-1 truncate type-strong">{ev.title}</span>
        <span className="shrink-0 text-content-secondary">{cal.label}</span>
      </button>
    );
  }
  const clock = showTime && time ? <span className="inline-block whitespace-nowrap text-content-secondary">{time}</span> : null;
  // The time keeps to the title's last word (or the part after its hyphen, where a line may break too), and leaves it only where the two are wider than the block.
  const last = Math.max(ev.title.lastIndexOf(' '), ev.title.lastIndexOf('-')) + 1;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      data-event={ev.id}
      title={`${ev.title} / ${whenLabel(ev)}`}
      // No frame: the role's bar and its tint say what it is, as calendars draw events. A 1px frame
      // beside the grid's own rules read as doubled lines (shape.ts, 'nearMiss').
      className={`${base} border-0 border-l-4 pl-1 text-content-primary ${role.block} ${className}`}
      style={style}
      {...rest}
    >
      {/* Whole lines only: a time wraps whole or, with no room left, out of sight. The accessible name and the
          popover keep it. The arrow stands outside the clip, so it always shows. */}
      <span className={`flex items-end gap-x-1 ${glyphOnly ? 'max-md:sr-only' : ''}`}>
        <span className="block min-w-0 overflow-hidden" style={{ maxHeight: `${lines}lh` }}>
          {lines > 1 && clock && !continuesLeft ? (
            <>
              <span className="type-strong">{ev.title.slice(0, last)}</span>
              <span className="inline-block"><span className="mr-1 type-strong">{ev.title.slice(last)}</span>{clock}</span>
            </>
          ) : (
            <>
              <span className={`mr-1 type-strong ${lines > 1 ? '' : 'inline-block max-w-full truncate align-bottom'}`}>{continuesLeft ? <ChevronLeftIcon size="sm" /> : null}{ev.title}</span>
              {clock}
            </>
          )}
        </span>
        {continuesRight ? <ChevronRightIcon size="sm" className="shrink-0 text-content-secondary" /> : null}
      </span>
    </button>
  );
}

/** An event's detail popover. The trigger is the event itself. */
function EventPopover({
  ev,
  trigger,
  onDelete,
  onDuplicate,
}: {
  ev: CalEvent;
  trigger: ReactNode;
  onDelete: (id: string) => void;
  onDuplicate: (ev: CalEvent) => void;
}) {
  const cal = calOf(ev.cal);
  return (
    <Popover trigger={trigger as never} title={ev.title} side="right" align="start" onOpenChange={(open) => open && shown(ev.id, ev.title)}>
      <dl className="m-0 grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2 type-note">
        <dt className="text-content-muted">When</dt>
        <dd className="m-0">{whenLabel(ev)}</dd>
        <dt className="text-content-muted">Calendar</dt>
        <dd className="m-0 flex items-center gap-2">
          <span aria-hidden className={`inline-block size-3 ${ROLE[cal.role].swatch}`} />
          {cal.label}
        </dd>
        {ev.where ? (<><dt className="text-content-muted">Where</dt><dd className="m-0">{ev.where}</dd></>) : null}
        {ev.note ? (<><dt className="text-content-muted">Notes</dt><dd className="m-0">{ev.note}</dd></>) : null}
        {ev.link ? (<><dt className="text-content-muted">About</dt><dd className="m-0"><InlineAction href={ev.link.href}>{ev.link.label}</InlineAction></dd></>) : null}
      </dl>
      <div className="mt-4">
        <Menu trigger={<Button size="xs">Actions</Button>}>
          <MenuItem onClick={() => onDuplicate(ev)}>Duplicate to next day</MenuItem>
          <MenuSeparator />
          <MenuItem intent="danger" onClick={() => onDelete(ev.id)}>Delete</MenuItem>
        </Menu>
      </div>
    </Popover>
  );
}

/* ---------- mini month navigator ---------- */

function addMonths(day: number, n: number): number {
  const { y, m } = parts(day);
  return dayIndex(y, m + n, 1);
}

/** The month view's grid: its first Monday, and how many weeks it spans. */
function monthCells(anchor: number): { first: number; weeks: number } {
  const { y, m } = parts(anchor);
  const first = startOfWeek(dayIndex(y, m, 1));
  const last = dayIndex(y, m + 1, 0);
  return { first, weeks: Math.ceil((last - first + 1) / 7) };
}

/** The design system's drawing for react-day-picker's parts; the library brings no stylesheet here. */
const MINI_CLASSES = {
  root: 'relative type-note',
  months: 'grid',
  month: 'grid gap-2',
  month_caption: 'flex h-control-sm items-center justify-center type-strong',
  nav: 'absolute inset-x-0 top-0 flex justify-between',
  button_previous: 'h-control-sm w-control-sm cursor-pointer border strong:border-2 border-edge-default strong:border-edge-strong hover:bg-surface-sunken [&_svg]:mx-auto [&_svg]:size-3 [&_svg]:fill-current',
  button_next: 'h-control-sm w-control-sm cursor-pointer border strong:border-2 border-edge-default strong:border-edge-strong hover:bg-surface-sunken [&_svg]:mx-auto [&_svg]:size-3 [&_svg]:fill-current',
  month_grid: 'w-full border-collapse',
  weekday: 'py-1 text-center type-normal text-content-muted',
  day: 'p-0 text-center',
  day_button: 'h-control-sm w-full cursor-pointer hover:bg-surface-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
  // Selection wins over today: the selected day is a fill with no ring, as before.
  selected: '[&>button]:bg-accent-primary [&>button]:type-strong [&>button]:text-content-inverse [&>button]:border-0!',
  today: '[&>button]:border-2 [&>button]:border-accent-tertiary [&>button]:type-strong',
  outside: 'text-content-muted',
};

function MiniMonth({ anchor, shown, onShown, onPick, weekMode }: { anchor: number; shown: number; onShown: (d: number) => void; onPick: (d: number) => void; weekMode: boolean }) {
  const week = startOfWeek(anchor);
  // react-day-picker owns the grid, the roving focus and the arrow, page and home keys.
  return (
    <div className="border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised p-2">
      <DayPicker
        mode="single"
        required
        timeZone="UTC"
        weekStartsOn={1}
        showOutsideDays
        today={dateOf(TODAY)}
        month={dateOf(shown)}
        onMonthChange={(m) => onShown(dayOf(m))}
        selected={dateOf(anchor)}
        onSelect={(d) => onPick(dayOf(d))}
        modifiers={{ inWeek: (d: Date) => weekMode && startOfWeek(dayOf(d)) === week }}
        modifiersClassNames={{ inWeek: 'bg-surface-sunken' }}
        formatters={{
          formatCaption: (m) => monthLabel(dayOf(m)),
          formatWeekdayName: (d) => WEEKDAYS[weekdayOf(dayOf(d))]![0]!,
        }}
        labels={{ labelGrid: (m) => `Date picker, ${monthLabel(dayOf(m))}` }}
        classNames={MINI_CLASSES}
      />
    </div>
  );
}

/* ---------- week / day time grid ---------- */

interface SharedActions {
  onDelete: (id: string) => void;
  onDuplicate: (ev: CalEvent) => void;
  onCreate: (day: number, minOfDay: number | null) => void;
}

function TimeGrid({
  days,
  events,
  density,
  anchor,
  setAnchor,
  actions,
  openDay,
}: {
  days: number[];
  events: CalEvent[];
  density: ReaderDensity;
  anchor: number;
  setAnchor: (d: number) => void;
  actions: SharedActions;
  openDay: (d: number) => void;
}) {
  const boost = useReaderTextBoost();
  // The shortest event is drawn a little over a third of an hour high, and has to hold a line.
  const H = HOUR_PX[density] + 4 * boost;
  const ppm = H / 60;
  const n = days.length;
  const [slot, setSlot] = useState(10 * 2 + 1); // half-hour index of the keyboard cursor
  const scrollRef = useRef<HTMLDivElement>(null);
  const [liveMsg, setLiveMsg] = useState('');
  // The hour at the top: 07:00 to begin with, and the same one when the reader's settings change its height.
  const topHour = useRef(7);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = topHour.current * H - 10;
  }, [H]);
  const lanes = useMemo(() => layoutLanes(events, days[0], n, false), [events, days, n]);
  const laneCount = lanes.reduce((m, l) => Math.max(m, l.lane + 1), 0);
  const placed = useMemo(() => days.map((d) => layoutDay(events, d, Math.ceil(18 / ppm))), [events, days, ppm]);
  const { shares, minWidth } = dayWidths(placed.map((day) => day.reduce((most, p) => Math.max(most, p.cols), 1)), GUTTER);
  const dayCols = shares.map((f) => `minmax(0, ${f}fr)`).join(' ');
  const cols = `${GUTTER}px ${dayCols}`;

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.target !== e.currentTarget) return;
    let s = slot;
    let d = anchor;
    switch (e.key) {
      case 'ArrowUp': s = Math.max(0, slot - 1); break;
      case 'ArrowDown': s = Math.min(47, slot + 1); break;
      case 'ArrowLeft': d = anchor - 1; break;
      case 'ArrowRight': d = anchor + 1; break;
      case 'PageUp': s = Math.max(0, slot - 8); break;
      case 'PageDown': s = Math.min(47, slot + 8); break;
      case 'Home': s = 0; break;
      case 'End': s = 47; break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        actions.onCreate(anchor, s * 30);
        return;
      default: return;
    }
    e.preventDefault();
    setSlot(s);
    if (d !== anchor) setAnchor(d);
    setLiveMsg(`${dayLabel(d)} ${hhmm(s * 30)}`);
    const el = scrollRef.current;
    if (el) {
      const y = s * 30 * ppm;
      if (y < el.scrollTop) el.scrollTop = y;
      else if (y + 15 * ppm > el.scrollTop + el.clientHeight) el.scrollTop = y + 15 * ppm - el.clientHeight;
    }
  };

  const nowY = (NOW_MIN - TODAY * MIN_DAY) * ppm;
  const acrossRef = useRef<HTMLDivElement>(null);
  const cue = useScrollCue(() => acrossRef.current);

  return (
    <div className={STRIP}>
      {/* On the row of days alone, so that no event is under one. */}
      <StripArrows cue={cue} className="bottom-auto h-12.5" />
      <div ref={acrossRef} className="overflow-x-auto border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised print:overflow-visible">
        <div style={{ minWidth }}>
          {/* day headers */}
          <div className="grid border-b strong:border-b-2 border-edge-default strong:border-edge-strong" style={{ gridTemplateColumns: cols }}>
            <div />
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => openDay(d)}
                aria-label={`Open ${dayLabel(d)}`}
                aria-current={d === TODAY ? 'date' : undefined}
                className={`cursor-pointer border-l border-edge-subtle py-1 text-center type-note hover:bg-surface-sunken ${d === TODAY ? 'bg-accent-tertiary type-strong text-content-inverse hover:bg-accent-tertiary' : ''}`}
              >
                <span className={`block ${d === TODAY ? '' : 'text-content-secondary'}`}>{WEEKDAYS[weekdayOf(d)]}</span>
                <span className="block type-heading-3 leading-6">{parts(d).d}</span>
              </button>
            ))}
          </div>
          {/* all-day row */}
          <div className="grid border-b strong:border-b-2 border-edge-default strong:border-edge-strong" style={{ gridTemplateColumns: cols }}>
            <div className="flex items-start justify-end px-1 pt-1 type-note text-content-muted">All-day</div>
            <div className="relative col-span-full col-start-2 grid [--lane:calc(20px+var(--ds-text-boost))]" style={{ gridColumn: `2 / span ${n}`, gridTemplateColumns: dayCols, gridAutoRows: 'calc(var(--lane) + 2px)', minHeight: `calc(${Math.max(1, laneCount)} * (var(--lane) + 2px) + 4px)` }}>
              {days.map((d, i) => (
                <div key={d} aria-hidden className="border-l border-edge-subtle" style={{ gridColumn: i + 1, gridRow: `1 / span ${Math.max(1, laneCount)}` }} />
              ))}
              {lanes.map((l) => (
                <div key={l.ev.id} className="z-10 px-px py-px" style={{ gridColumn: `${l.c0 + 1} / ${l.c1 + 2}`, gridRow: l.lane + 1 }}>
                  <EventPopover
                    ev={l.ev}
                    {...actions}
                    trigger={<EventButton ev={l.ev} shape="bar" continuesLeft={l.clipL} continuesRight={l.clipR} />}
                  />
                </div>
              ))}
            </div>
          </div>
          {/* time body */}
          <div ref={scrollRef} onScroll={(e) => { topHour.current = (e.currentTarget.scrollTop + 10) / H; }} className="max-h-[560px] overflow-y-auto print:max-h-none print:overflow-visible">
            <div
              role="grid"
              aria-label={`Time grid, ${rangeLabel(days[0], days[n - 1])}. Arrow keys move the cursor, Enter creates an event.`}
              aria-activedescendant={`slot-${anchor}`}
              tabIndex={0}
              onKeyDown={onKey}
              className="relative grid"
              style={{ gridTemplateColumns: cols, height: 24 * H }}
            >
              {/* hour rules, one layer; no half-hour rules, the grid reads without them */}
              <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="absolute inset-x-0 border-t border-edge-subtle" style={{ top: h * H, left: GUTTER }} />
                ))}
              </div>
              {/* gutter */}
              <div aria-hidden className="relative">
                {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => {
                  const nearNow = n > 0 && days.includes(TODAY) && Math.abs(h * H - nowY) < 14;
                  return nearNow ? null : (
                    <span key={h} className="absolute right-1 -translate-y-1/2 type-note text-content-muted" style={{ top: h * H }}>
                      {hhmm(h * 60)}
                    </span>
                  );
                })}
                {days.includes(TODAY) ? (
                  <span className="absolute right-1 z-20 -translate-y-1/2 bg-accent-tertiary px-1 type-label text-content-inverse" style={{ top: nowY }}>
                    {hhmm(NOW_MIN - TODAY * MIN_DAY)}
                  </span>
                ) : null}
              </div>
              {/* the row holding one gridcell per day */}
              <div role="row" className="contents">
                {days.map((d, i) => {
                  const active = d === anchor;
                  return (
                    // The cell is not a tab stop: the grid owns the keyboard
                    // (aria-activedescendant) and the click is the pointer path.
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
                    <div
                      key={d}
                      id={`slot-${d}`}
                      role="gridcell"
                      aria-label={`${dayLabel(d)}${active ? `, cursor ${hhmm(slot * 30)}` : ''}`}
                      aria-selected={active}
                      className="relative z-[1] border-l border-edge-subtle"
                      onClick={(e) => {
                        if (e.target !== e.currentTarget) return;
                        const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                        setAnchor(d);
                        const s = Math.min(47, Math.max(0, Math.floor(y / ppm / 30)));
                        setSlot(s);
                        actions.onCreate(d, s * 30);
                      }}
                    >
                      {active ? (
                        <div aria-hidden className="pointer-events-none absolute inset-x-0 z-0 border-2 border-accent-primary bg-accent-primary/10" style={{ top: slot * 30 * ppm, height: 30 * ppm }} />
                      ) : null}
                      {placed[i].map((p) => {
                        const { left, width } = blockBox(p);
                        const px = p.height * ppm - 1;
                        // Flush with the day's rule on the left, so the bar and the rule read as one edge; a gap on the right.
                        const style: CSSProperties = {
                          top: p.top * ppm,
                          height: px,
                          left: `${left}%`,
                          width: `calc(${width}% - 4px)`,
                          zIndex: 10 + p.col,
                          position: 'absolute',
                        };
                        return (
                          <EventPopover
                            key={p.ev.id}
                            ev={p.ev}
                            {...actions}
                            trigger={
                              <EventButton
                                ev={p.ev}
                                shape="block"
                                showTime={!p.contFrom}
                                continuesLeft={p.contFrom}
                                continuesRight={p.contTo}
                                lines={Math.max(1, Math.floor((px + LINE_GAP) / (LINE_PX + boost)))}
                                style={style}
                              />
                            }
                          />
                        );
                      })}
                      {d === TODAY ? (
                        <div aria-hidden className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-accent-tertiary" style={{ top: nowY - 1 }}>
                          <span className="absolute -left-1 -top-1 size-2.5 bg-accent-tertiary" />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <p role="status" className="sr-only">{liveMsg}</p>
      </div>
    </div>
  );
}

/* ---------- month ---------- */

function MonthGrid({ events, anchor, setAnchor, actions, openDay }: { events: CalEvent[]; anchor: number; setAnchor: (d: number) => void; actions: SharedActions; openDay: (d: number) => void }) {
  const { first, weeks } = monthCells(anchor);
  const month = parts(anchor).m;
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: ReactKeyboardEvent, d: number) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      actions.onCreate(d, null);
      return;
    }
    if (!delta) return;
    e.preventDefault();
    const next = d + delta;
    setAnchor(next);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
  };
  return (
    <div className="overflow-x-auto border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised print:overflow-visible">
      <div ref={ref} role="group" aria-label={`Month, ${monthLabel(anchor)}`} className="min-w-[320px]">
        <div className="grid grid-cols-7 border-b strong:border-b-2 border-edge-default strong:border-edge-strong" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1 text-center type-note text-content-secondary">{w}</span>
          ))}
        </div>
        {Array.from({ length: weeks }, (_, wi) => {
          const wk = first + wi * 7;
          const lanes = layoutLanes(events, wk, 7, true);
          const hidden: number[] = Array(7).fill(0);
          for (const l of lanes) if (l.lane >= MAX_LANES) for (let c = l.c0; c <= l.c1; c++) hidden[c]++;
          return (
            <div
              key={wk}
              className="relative grid grid-cols-7 border-b border-edge-subtle [--lane:calc(20px+var(--ds-text-boost))] max-md:[--lane:8px]"
              style={{ gridTemplateRows: `28px repeat(${MAX_LANES}, calc(var(--lane) + 2px)) 22px` }}
            >
              {Array.from({ length: 7 }, (_, di) => {
                const d = wk + di;
                const out = parts(d).m !== month;
                return (
                  <div
                    key={d}
                    className={`relative border-l border-edge-subtle ${out ? 'bg-surface-sunken' : ''}`}
                    style={{ gridColumn: di + 1, gridRow: '1 / -1' }}
                  >
                    <button
                      type="button"
                      data-day={d}
                      tabIndex={d === anchor ? 0 : -1}
                      aria-label={dayLabel(d)}
                      aria-current={d === TODAY ? 'date' : undefined}
                      onClick={() => { setAnchor(d); actions.onCreate(d, null); }}
                      onFocus={() => setAnchor(d)}
                      onKeyDown={(e) => move(e, d)}
                      className={`absolute inset-0 flex cursor-pointer items-start justify-start text-left type-note hover:bg-surface-sunken ${d === anchor ? 'outline-2 -outline-offset-2 outline-accent-primary' : ''}`}
                    >
                      <span className={`m-1 inline-block min-w-6 whitespace-nowrap px-1 text-center type-strong ${d === TODAY ? 'bg-accent-tertiary text-content-inverse' : out ? 'text-content-muted' : ''}`}>
                        {parts(d).d === 1 ? `${MONTHS[parts(d).m - 1]} 1` : parts(d).d}
                      </span>
                    </button>
                  </div>
                );
              })}
              {lanes.filter((l) => l.lane < MAX_LANES).map((l) => (
                <div key={l.ev.id} className="z-10 px-px pt-px" style={{ gridColumn: `${l.c0 + 1} / ${l.c1 + 2}`, gridRow: l.lane + 2 }}>
                  <EventPopover
                    ev={l.ev}
                    {...actions}
                    trigger={
                      l.ev.allDay || l.c1 > l.c0 ? (
                        <EventButton ev={l.ev} shape="bar" continuesLeft={l.clipL} continuesRight={l.clipR} glyphOnly />
                      ) : (
                        <EventButton ev={l.ev} shape="block" showTime className="h-[var(--lane)]" glyphOnly />
                      )
                    }
                  />
                </div>
              ))}
              {hidden.map((count, c) =>
                count ? (
                  <div key={c} className="z-10 px-px" style={{ gridColumn: c + 1, gridRow: MAX_LANES + 2 }}>
                    <Popover
                      trigger={<button type="button" aria-label={`${count} more events on ${dayLabel(wk + c)}`} className="h-5 w-full cursor-pointer text-left type-label text-content-secondary hover:bg-surface-sunken"><span className="max-md:sr-only">+{count} More</span><span className="md:hidden" aria-hidden>+{count}</span></button> as never}
                      title={dayLabel(wk + c)}
                      side="right"
                    >
                      <ul className="m-0 flex list-none flex-col gap-1 p-0">
                        {eventsOnDay(events, wk + c).map((ev) => (
                          <li key={ev.id}>
                            <EventPopover ev={ev} {...actions} trigger={<EventButton ev={ev} shape="row" />} />
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3"><Button size="xs" onClick={() => openDay(wk + c)}>Open day</Button></div>
                    </Popover>
                  </div>
                ) : null,
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- agenda ---------- */

function Agenda({ events, anchor, actions }: { events: CalEvent[]; anchor: number; actions: SharedActions }) {
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 21 }, (_, i) => start + i).filter((d) => eventsOnDay(events, d).length || d === TODAY);
  return (
    <div className="border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised">
      {days.map((d) => {
        const list = eventsOnDay(events, d);
        return (
          <section key={d} aria-label={dayLabel(d)} className="grid gap-2 border-b border-edge-subtle p-3 last:border-b-0 md:grid-cols-[9rem_1fr]">
            <h3 className={`m-0 type-heading-4 ${d === TODAY ? 'text-accent-tertiary' : ''}`}>
              {dayLabel(d)}{d === TODAY ? <span className="block type-note">Today</span> : null}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {list.length ? list.map((ev) => (
                <li key={ev.id}>
                  <EventPopover ev={ev} {...actions} trigger={<EventButton ev={ev} shape="row" />} />
                </li>
              )) : <li className="type-note text-content-muted">Nothing scheduled</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- create dialog ---------- */

interface Draft { title: string; date: string; start: string; end: string; cal: CalendarId; allDay: boolean }

function CreateModal({ draft, setDraft, errors, onClose, onSave }: { draft: Draft | null; setDraft: (d: Draft) => void; errors: Record<string, string>; onClose: () => void; onSave: () => void }) {
  const d = draft;
  const formId = useId();
  return (
    <Modal
      open={d !== null}
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="New event"
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={formId}>Save</Button>
        </div>
      }
    >
      {d ? (
        <form id={formId} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSave(); }}>
          <Input label="Title" value={d.title} error={errors.title} onChange={(e) => setDraft({ ...d, title: e.target.value })} />
          <Input label="Date" type="date" value={d.date} error={errors.date} onChange={(e) => setDraft({ ...d, date: e.target.value })} />
          <Checkbox label="All day" checked={d.allDay} onCheckedChange={(v) => setDraft({ ...d, allDay: v })} />
          {!d.allDay ? (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Start" type="time" value={d.start} error={errors.start} onChange={(e) => setDraft({ ...d, start: e.target.value })} />
              <Input label="End" type="time" value={d.end} error={errors.end} onChange={(e) => setDraft({ ...d, end: e.target.value })} />
            </div>
          ) : null}
          <Select
            label="Calendar"
            value={d.cal}
            onValueChange={(v) => setDraft({ ...d, cal: v as CalendarId })}
            options={CALENDARS.map((c) => ({ value: c.id, label: c.label }))}
          />
        </form>
      ) : null}
    </Modal>
  );
}

/* ---------- the app ---------- */

const NOTHING: [] = [];

export default function CalendarApp() {
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchorRaw] = useState(TODAY);
  const [miniShown, setMiniShown] = useState(TODAY);
  const [events, setEvents] = useState<CalEvent[]>(SEED_EVENTS);
  const [off, setOff] = useState<CalendarId[]>([]);
  const density = useReaderDensity();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serial, setSerial] = useState(0);
  const [toast, setToast] = useState('');

  const setAnchor = useCallback((d: number) => { setAnchorRaw(d); setMiniShown(d); }, []);
  const visible = useMemo(() => events.filter((e) => !off.includes(e.cal)), [events, off]);

  const step = (dir: -1 | 1) => {
    if (view === 'month') setAnchor(addMonths(anchor, dir));
    else if (view === 'day') setAnchor(anchor + dir);
    else setAnchor(anchor + dir * 7);
  };
  const days = useMemo(() => (view === 'day' ? [anchor] : Array.from({ length: 7 }, (_, i) => startOfWeek(anchor) + i)), [view, anchor]);
  const title = view === 'month' ? monthLabel(anchor) : view === 'day' ? dayLabel(anchor) : rangeLabel(days[0], days[days.length - 1]);

  const create = (day: number, minOfDay: number | null) => {
    setErrors({});
    const s = minOfDay ?? 9 * 60;
    setDraft({ title: '', date: isoDay(day), start: hhmm(s), end: hhmm(Math.min(s + 60, 23 * 60 + 59)), cal: 'work', allDay: minOfDay === null && view === 'month' });
  };
  const save = () => {
    if (!draft) return;
    const e: Record<string, string> = {};
    const day = parseIsoDay(draft.date);
    if (!draft.title.trim()) e.title = 'Give the event a title.';
    if (day === null) e.date = 'Use a date such as 2026-10-14.';
    const a = parseHhmm(draft.start);
    const b = parseHhmm(draft.end);
    if (!draft.allDay) {
      if (a === null) e.start = 'Set a start time.';
      if (b === null) e.end = 'Set an end time.';
      if (a !== null && b !== null && b <= a) e.end = 'End must be after start.';
    }
    setErrors(e);
    if (Object.keys(e).length || day === null) return;
    const id = `n${serial + 1}`;
    setSerial(serial + 1);
    const ev: CalEvent = draft.allDay
      ? { id, title: draft.title.trim(), cal: draft.cal, s: day * MIN_DAY, e: (day + 1) * MIN_DAY, allDay: true }
      : { id, title: draft.title.trim(), cal: draft.cal, s: day * MIN_DAY + (a as number), e: day * MIN_DAY + (b as number), allDay: false };
    setEvents((list) => [...list, ev]);
    setAnchor(day);
    setDraft(null);
    setToast(`Created ${ev.title} / ${whenLabel(ev)}`);
  };
  const actions: SharedActions = {
    onDelete: (id) => { setEvents((l) => l.filter((x) => x.id !== id)); setToast('Event deleted'); },
    onDuplicate: (ev) => {
      const id = `n${serial + 1}`;
      setSerial(serial + 1);
      setEvents((l) => [...l, { ...ev, id, s: ev.s + MIN_DAY, e: ev.e + MIN_DAY }]);
      setToast('Event duplicated to next day');
    },
    onCreate: create,
  };
  // An event linked to from elsewhere: brought into view here, then opened from its own block once that is drawn.
  const root = useRef<HTMLDivElement>(null);
  useLinkedItem((id) => {
    const ev = events.find((x) => x.id === id);
    if (!ev) return;
    flushSync(() => {
      setAnchor(Math.floor(ev.s / MIN_DAY));
      setOff((o) => o.filter((cal) => cal !== ev.cal));
      if (view === 'month' || view === 'agenda') setView('week');
    });
    const block = root.current?.querySelector<HTMLElement>(`[data-event="${id}"]`);
    if (!block) return;
    reveal(block);
    if (block.getAttribute('aria-expanded') !== 'true') block.click();
  });
  const openDay = (d: number) => { setAnchor(d); setView('day'); };

  const onRootKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || t.closest('input,textarea,select,[role="dialog"],[role="menu"],[role="listbox"]')) return;
    const map: Record<string, () => void> = {
      t: () => setAnchor(TODAY),
      w: () => setView('week'),
      d: () => setView('day'),
      m: () => setView('month'),
      a: () => setView('agenda'),
      c: () => create(anchor, null),
    };
    const fn = map[e.key.toLowerCase()];
    if (fn) { e.preventDefault(); fn(); }
  };

  useBar(title, NOTHING, () => {});
  const calendars = (
    <fieldset className="m-0 border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-raised p-2">
      <legend className="px-1 type-label">Calendars</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
        {CALENDARS.map((c) => (
          <Checkbox
            key={c.id}
            label={c.label}
            accent={c.role}
            checked={!off.includes(c.id)}
            onCheckedChange={(on) => setOff((all) => (on ? all.filter((one) => one !== c.id) : [...all, c.id]))}
          />
        ))}
      </div>
    </fieldset>
  );

  return (
    // The shortcut layer is a progressive enhancement over the visible controls.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={root} data-type-set="dense" className="bg-surface-base text-content-primary" onKeyDown={onRootKey}>
      {/* One control step for the whole toolbar: the default md, a touch target on a phone, so buttons, view switch and menu share one height. */}
      <div className="flex flex-wrap items-center gap-2 border-b strong:border-b-2 border-edge-default strong:border-edge-strong p-2 print:hidden">
        <ButtonGroup aria-label="Calendar navigation" className="gap-2">
          <Button variant="primary" onClick={() => create(anchor, null)}>Create</Button>
          <Button onClick={() => setAnchor(TODAY)}>Today</Button>
          <Button square aria-label="Previous" onClick={() => step(-1)}><ChevronLeftIcon /></Button>
          <Button square aria-label="Next" onClick={() => step(1)}><ChevronRightIcon /></Button>
        </ButtonGroup>
        <h2 className="m-0 min-w-0 flex-1 max-sm:order-last max-sm:basis-full type-heading-1 [[data-barred]_&]:sr-only" aria-live="polite">{title}</h2>
        {/* A segmented control on the toolbar's step: no title bar around it, so it is one box the buttons' height.
            On a phone it takes the whole row, its four tabs equal, as the folder tabs did before. */}
        <Tabs value={view} onValueChange={(v) => setView(v as View)} accent="primary" variant="segmented" className="max-sm:order-2 max-sm:basis-full">
          <TabsList label="Calendar view" className="border-0 bg-transparent p-0 max-sm:w-full max-sm:[&>[role=tablist]]:flex-1">
            <TabsTab value="week" className="max-sm:flex-1 max-sm:justify-center">Week</TabsTab>
            <TabsTab value="day" className="max-sm:flex-1 max-sm:justify-center">Day</TabsTab>
            <TabsTab value="month" className="max-sm:flex-1 max-sm:justify-center">Month</TabsTab>
            <TabsTab value="agenda" className="max-sm:flex-1 max-sm:justify-center">Agenda</TabsTab>
          </TabsList>
        </Tabs>
        <Popover trigger={<Button square aria-label="Options" className="max-sm:order-1 max-sm:ml-auto"><MoreIcon /></Button>} title="Options" align="end">
          <div className="grid gap-3">
            {/* Beside the calendar where there is room for it there. */}
            <div className="lg:hidden">{calendars}</div>
            <ButtonGroup>
              <Button onClick={() => setOff([])}>Show all calendars</Button>
              <Button onClick={() => window.print()}>Print</Button>
            </ButtonGroup>
          </div>
        </Popover>
      </div>
      <p className="m-0 hidden border-b border-edge-subtle px-3 py-1 type-note text-content-muted print:block">
        {title}, {view} view
      </p>
      <div className="grid gap-3 p-2 lg:grid-cols-[15rem_1fr]">
        <aside className="flex flex-col gap-3 max-lg:hidden print:hidden" aria-label="Calendar navigation">
          <div>
            <MiniMonth
              anchor={anchor}
              shown={miniShown}
              onShown={setMiniShown}
              onPick={(d) => { setAnchorRaw(d); }}
              weekMode={view === 'week'}
            />
          </div>
          {calendars}
        </aside>
        <div className="min-w-0" role="region" aria-label="Calendar">
          {view === 'week' || view === 'day' ? (
            <TimeGrid key={view} days={days} events={visible} density={density} anchor={anchor} setAnchor={setAnchor} actions={actions} openDay={openDay} />
          ) : null}
          {view === 'month' ? <MonthGrid events={visible} anchor={anchor} setAnchor={setAnchor} actions={actions} openDay={openDay} /> : null}
          {view === 'agenda' ? <Agenda events={visible} anchor={anchor} actions={actions} /> : null}
          <p role="status" className="m-0 mt-2 min-h-5 type-note text-content-secondary print:hidden">{toast}</p>
        </div>
      </div>
      <CreateModal draft={draft} setDraft={setDraft} errors={errors} onClose={() => setDraft(null)} onSave={save} />
    </div>
  );
}
