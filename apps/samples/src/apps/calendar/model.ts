/**
 * Calendar model: seeded events, UTC date arithmetic and the two layout
 * algorithms a calendar needs (overlap columns inside a day, lanes across a
 * week). Pure and deterministic: a fixed epoch, no clock, no locale formatting.
 *
 * Time is minutes since 1970-01-01T00:00Z. A day is an integer count of days
 * from the same epoch. All-day events are stored as whole-day minute ranges so
 * one overlap test serves both kinds.
 */

export type CalendarId = 'work' | 'team' | 'personal' | 'health' | 'holiday';
/** Colour roles a calendar may wear. Roles only, never hue names. */
export type CalendarRole = 'primary' | 'secondary' | 'tertiary' | 'success' | 'quiet';

export interface CalendarDef {
  id: CalendarId;
  label: string;
  role: CalendarRole;
}

export const CALENDARS: CalendarDef[] = [
  { id: 'work', label: 'Work', role: 'primary' },
  { id: 'team', label: 'Team', role: 'secondary' },
  { id: 'personal', label: 'Personal', role: 'tertiary' },
  { id: 'health', label: 'Health', role: 'success' },
  { id: 'holiday', label: 'Holidays', role: 'quiet' },
];

export interface CalEvent {
  id: string;
  title: string;
  cal: CalendarId;
  /** Start, minutes since epoch. */
  s: number;
  /** End (exclusive), minutes since epoch. */
  e: number;
  allDay: boolean;
  where?: string;
  note?: string;
  /** Something in another sample it is about. */
  link?: { label: string; href: string };
}

import { UTCDate } from '@date-fns/utc';
import { addDays, differenceInCalendarDays, format, getDate, getISODay, getMonth, getYear, isSameMonth, isValid, parse, startOfISOWeek } from 'date-fns';

export const MIN_DAY = 1440;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Days are whole days since the epoch, so the layouts can add and compare them as numbers.
// date-fns does the calendar arithmetic, in UTC, on the edges.
const EPOCH = new UTCDate(0);
/** The UTC date a day number names. */
export function dateOf(day: number): UTCDate {
  return addDays(EPOCH, day);
}
/** The day number of a date, read in UTC. */
export function dayOf(date: Date): number {
  return differenceInCalendarDays(new UTCDate(date), EPOCH);
}
/** A day from a year, a 1-based month and a day; out-of-range parts roll over, as `Date.UTC` does. */
export function dayIndex(y: number, m: number, d: number): number {
  return dayOf(new UTCDate(y, m - 1, d));
}
export function parts(day: number): { y: number; m: number; d: number } {
  const dt = dateOf(day);
  return { y: getYear(dt), m: getMonth(dt) + 1, d: getDate(dt) };
}
/** Monday = 0. */
export function weekdayOf(day: number): number {
  return getISODay(dateOf(day)) - 1;
}
export function startOfWeek(day: number): number {
  return dayOf(startOfISOWeek(dateOf(day)));
}
export function isoDay(day: number): string {
  return format(dateOf(day), 'yyyy-MM-dd');
}
/** A `yyyy-MM-dd` day, or null when it is not a real date (2026-02-30 is refused, not rolled over). */
export function parseIsoDay(s: string): number | null {
  const dt = parse(s, 'yyyy-MM-dd', EPOCH);
  return isValid(dt) ? dayOf(dt) : null;
}
const p2 = (n: number) => String(n).padStart(2, '0');
export function hhmm(minOfDay: number): string {
  return `${p2(Math.floor(minOfDay / 60))}:${p2(minOfDay % 60)}`;
}
export function parseHhmm(s: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export function dayLabel(day: number): string {
  return format(dateOf(day), 'EEE d MMM');
}
export function monthLabel(day: number): string {
  return format(dateOf(day), 'MMM yyyy');
}
export function rangeLabel(first: number, last: number): string {
  const a = dateOf(first);
  const b = dateOf(last);
  const label =
    first === last
      ? format(a, 'd MMM yyyy')
      : isSameMonth(a, b)
        ? `${format(a, 'd')} - ${format(b, 'd MMM yyyy')}`
        : `${format(a, 'd MMM')} - ${format(b, 'd MMM yyyy')}`;
  return label;
}
export function whenLabel(ev: CalEvent): string {
  const d0 = Math.floor(ev.s / MIN_DAY);
  if (ev.allDay) {
    const d1 = Math.floor((ev.e - 1) / MIN_DAY);
    return d0 === d1 ? `${dayLabel(d0)} / ALL DAY` : `${dayLabel(d0)} - ${dayLabel(d1)} / ALL DAY`;
  }
  const d1 = Math.floor((ev.e - 1) / MIN_DAY);
  const t0 = hhmm(ev.s - d0 * MIN_DAY);
  const t1 = hhmm(ev.e - d1 * MIN_DAY);
  return d0 === d1 ? `${dayLabel(d0)} / ${t0} - ${t1}` : `${dayLabel(d0)} ${t0} - ${dayLabel(d1)} ${t1}`;
}

/** The fixed "now": Wednesday 14 October 2026, 10:42 UTC. */
export const TODAY = dayIndex(2026, 10, 14);
export const NOW_MIN = TODAY * MIN_DAY + 10 * 60 + 42;

let seq = 0;
function timed(title: string, cal: CalendarId, date: string, from: string, to: string, where?: string, note?: string): CalEvent {
  const day = parseIsoDay(date) as number;
  // `to` may be "24:00" or run past midnight with "+1" semantics via 25:00 etc.
  const [fh, fm] = from.split(':').map(Number);
  const [th, tm] = to.split(':').map(Number);
  return { id: `e${++seq}`, title, cal, s: day * MIN_DAY + fh * 60 + fm, e: day * MIN_DAY + th * 60 + tm, allDay: false, where, note };
}
function whole(title: string, cal: CalendarId, from: string, to: string, where?: string, note?: string): CalEvent {
  const a = parseIsoDay(from) as number;
  const b = parseIsoDay(to) as number;
  return { id: `e${++seq}`, title, cal, s: a * MIN_DAY, e: (b + 1) * MIN_DAY, allDay: true, where, note };
}

function buildSeed(): CalEvent[] {
  seq = 0;
  const out: CalEvent[] = [];
  // Daily stand-up across three weeks: many identical short events.
  for (let d = parseIsoDay('2026-10-05') as number; d <= (parseIsoDay('2026-10-23') as number); d++) {
    if (weekdayOf(d) < 5) out.push(timed('Stand-up', 'team', isoDay(d), '09:30', '09:45', 'Room 2 and Meet', 'Blockers only.'));
  }
  out.push(
    // Overlap cluster on Wednesday (today): 4 events, 3 columns.
    timed('Design review', 'work', '2026-10-14', '10:00', '11:00', 'Room 4', 'Calendar grid, final pass.'),
    { ...timed('Vendor call', 'work', '2026-10-14', '10:30', '11:30', 'Meet', 'Renewal terms.'), link: { label: 'DS-114 on the board', href: '/kanban/?item=DS-114' } },
    { ...timed('1:1 Alex', 'team', '2026-10-14', '10:45', '12:00', 'Walk', 'Quarter goals.'), link: { label: 'DS-102 on the board', href: '/kanban/?item=DS-102' } },
    timed('Ship notes', 'work', '2026-10-14', '11:45', '12:15', undefined, 'Draft in the release doc.'),
    timed('Lunch', 'personal', '2026-10-14', '12:30', '13:15'),
    timed('Pairing on tokens', 'team', '2026-10-14', '14:00', '16:00', 'Room 2'),
    timed('Physio', 'health', '2026-10-14', '17:15', '18:00', 'Clinic 9', 'Bring the band.'),
    timed('Quick sync', 'work', '2026-10-14', '15:00', '15:15'),
    // Monday
    timed('Planning', 'work', '2026-10-12', '11:00', '12:30', 'Room 4'),
    timed('Run', 'health', '2026-10-12', '07:00', '07:45'),
    timed('Dentist', 'health', '2026-10-12', '16:30', '17:30', 'Clinic 2'),
    // Tuesday
    timed('Retro', 'team', '2026-10-13', '13:00', '14:00', 'Room 2'),
    timed('Groceries', 'personal', '2026-10-13', '18:00', '18:45'),
    timed('Interview', 'work', '2026-10-13', '14:00', '15:00', 'Meet'),
    // Thursday, including an overnight on-call that crosses midnight.
    timed('On-call handover', 'work', '2026-10-15', '09:00', '09:30'),
    timed('Arch sync', 'work', '2026-10-15', '13:30', '15:30', 'Room 1'),
    timed('On-call', 'team', '2026-10-15', '22:00', '25:30', undefined, 'Primary. Pager on.'),
    // Friday
    timed('Demo day', 'work', '2026-10-16', '15:00', '16:30', 'Atrium'),
    timed('Yoga', 'health', '2026-10-16', '07:30', '08:15'),
    timed('Dinner with Mara', 'personal', '2026-10-16', '19:00', '21:30', 'Kiln'),
    // Weekend
    timed('Long run', 'health', '2026-10-17', '08:00', '10:00'),
    timed('Market', 'personal', '2026-10-17', '10:30', '12:00'),
    timed('Family call', 'personal', '2026-10-18', '11:00', '12:00'),
    // All-day and multi-day
    whole('Offsite', 'work', '2026-10-13', '2026-10-15', 'Harbour House', 'Three days, no laptops in sessions.'),
    whole('Release freeze', 'team', '2026-10-14', '2026-10-16'),
    whole('Plant swap', 'personal', '2026-10-17', '2026-10-17'),
    whole('Labour Day (observed)', 'holiday', '2026-10-12', '2026-10-12'),
    whole('School break', 'holiday', '2026-10-19', '2026-10-23'),
    whole('Sprint 41', 'team', '2026-10-05', '2026-10-16'),
    whole('Sprint 42', 'team', '2026-10-19', '2026-10-30'),
    // Other weeks, for month and agenda.
    timed('Quarter review', 'work', '2026-10-06', '13:00', '15:00', 'Room 4'),
    timed('Dental floss club', 'health', '2026-10-07', '08:00', '08:30'),
    timed('Board prep', 'work', '2026-10-08', '10:00', '11:30'),
    timed('Pizza Friday', 'personal', '2026-10-09', '12:30', '13:30'),
    timed('All hands', 'work', '2026-10-20', '16:00', '17:00', 'Atrium'),
    timed('Onboarding', 'work', '2026-10-21', '10:00', '12:00', 'Room 1'),
    timed('Presentation', 'work', '2026-10-21', '11:00', '12:30', 'Room 4'),
    timed('1:1 / sam', 'team', '2026-10-21', '11:30', '12:00'),
    timed('Physio', 'health', '2026-10-21', '17:15', '18:00', 'Clinic 9'),
    timed('Halloween party', 'personal', '2026-10-31', '19:00', '23:00'),
    timed('Planning', 'work', '2026-10-26', '11:00', '12:30', 'Room 4'),
    timed('Planning', 'work', '2026-11-02', '11:00', '12:30', 'Room 4'),
    whole('Daylight saving ends', 'holiday', '2026-11-01', '2026-11-01'),
    whole('Anniversary', 'personal', '2026-10-28', '2026-10-28'),
  );
  for (const d of [1, 2, 3]) out.push(timed('Physio', 'health', `2026-10-${p2(d)}`, '17:15', '18:00'));
  return out;
}
export const SEED_EVENTS: CalEvent[] = buildSeed();

/* ---------- layout ---------- */

export interface Placed {
  ev: CalEvent;
  /** Minutes from the top of the day grid. */
  top: number;
  height: number;
  col: number;
  cols: number;
  /** Columns this block may stretch across (>= 1) into free columns to its right. */
  span: number;
  /** Starts before / ends after this day (continuation arrows). */
  contFrom: boolean;
  contTo: boolean;
}

/**
 * Pack one day's timed events into overlap columns.
 *
 * Events that touch transitively form a cluster; each takes the first column
 * whose previous occupant has ended. Within a cluster every block is 1/cols
 * wide, then stretches right across columns that are free for its whole
 * duration. A minimum visual height keeps a 15 minute event legible, and
 * overlap is judged on the *displayed* extent so short blocks never overprint.
 * One too near midnight to have that height starts earlier, never past the grid's end.
 */
export function layoutDay(events: CalEvent[], day: number, minVisible: number): Placed[] {
  const base = day * MIN_DAY;
  const segs = events
    .filter((ev) => !ev.allDay && ev.e > base && ev.s < base + MIN_DAY)
    .map((ev) => {
      const from = Math.max(ev.s, base) - base;
      const b = Math.min(MIN_DAY, Math.max(Math.min(ev.e, base + MIN_DAY) - base, from + minVisible));
      return { ev, a: Math.min(from, b - minVisible), b, contFrom: ev.s < base, contTo: ev.e > base + MIN_DAY };
    })
    .sort((x, y) => x.a - y.a || y.b - x.b || x.ev.id.localeCompare(y.ev.id));

  const placed: Placed[] = [];
  let cluster: typeof segs = [];
  let clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const colEnds: number[] = [];
    const assigned = cluster.map((sg) => {
      let c = colEnds.findIndex((end) => end <= sg.a);
      if (c === -1) { c = colEnds.length; colEnds.push(sg.b); } else colEnds[c] = sg.b;
      return { sg, c };
    });
    const cols = colEnds.length;
    for (const { sg, c } of assigned) {
      let span = 1;
      for (let k = c + 1; k < cols; k++) {
        const blocked = assigned.some((o) => o.c === k && o.sg.a < sg.b && o.sg.b > sg.a);
        if (blocked) break;
        span++;
      }
      placed.push({ ev: sg.ev, top: sg.a, height: sg.b - sg.a, col: c, cols, span, contFrom: sg.contFrom, contTo: sg.contTo });
    }
    cluster = [];
  };
  for (const sg of segs) {
    if (cluster.length && sg.a >= clusterEnd) flush();
    if (!cluster.length) clusterEnd = sg.b;
    cluster.push(sg);
    clusterEnd = Math.max(clusterEnd, sg.b);
  }
  flush();
  return placed;
}

/** Where a block sits across its day, in percent: its own columns, so no block covers another. */
export function blockBox(p: Pick<Placed, 'col' | 'cols' | 'span'>): { left: number; width: number } {
  return { left: (p.col / p.cols) * 100, width: (p.span / p.cols) * 100 };
}

/** The least a column of events may be drawn at, in px: the start of a word, and a target a finger can hit. */
export const MIN_COL_PX = 44;
/** The least a week is drawn at. A narrower screen scrolls it. */
const MIN_WEEK_PX = 640;

/**
 * How the days on show divide the width, from the most events each holds side by side.
 *
 * In a week a busier day takes a larger share, so three at once stay readable without covering each
 * other. Where even that would leave a column under `MIN_COL_PX`, the grid gets wider and scrolls.
 */
export function dayWidths(most: number[], gutter: number): { shares: number[]; minWidth: number } {
  const week = most.length > 1;
  const shares = most.map((n) => (!week || n < 2 ? 1 : n === 2 ? 1.25 : 0.7 * n));
  const total = shares.reduce((sum, f) => sum + f, 0);
  const perColumn = Math.min(...shares.map((f, i) => f / Math.max(1, most[i])));
  return { shares, minWidth: Math.max(week ? MIN_WEEK_PX : 0, Math.ceil(gutter + (total * MIN_COL_PX) / perColumn)) };
}

export interface Lane {
  ev: CalEvent;
  /** 0-based first and last column inside the row (clipped to the row). */
  c0: number;
  c1: number;
  lane: number;
  clipL: boolean;
  clipR: boolean;
}

/**
 * Lane assignment for the all-day row and for every month week. `segmentTimed`
 * puts single-day timed events into the same lanes (the month view draws them
 * as one-line chips); the week view passes false and gets all-day events only.
 */
export function layoutLanes(events: CalEvent[], firstDay: number, days: number, segmentTimed: boolean): Lane[] {
  const lastDay = firstDay + days - 1;
  const items = events
    .filter((ev) => (segmentTimed || ev.allDay) && ev.e > firstDay * MIN_DAY && ev.s < (lastDay + 1) * MIN_DAY)
    .map((ev) => {
      const d0 = Math.floor(ev.s / MIN_DAY);
      const d1 = Math.floor((ev.e - 1) / MIN_DAY);
      return { ev, d0, d1, c0: Math.max(d0, firstDay) - firstDay, c1: Math.min(d1, lastDay) - firstDay, clipL: d0 < firstDay, clipR: d1 > lastDay };
    })
    .sort((a, b) => a.d0 - b.d0 || (b.d1 - b.d0) - (a.d1 - a.d0) || Number(b.ev.allDay) - Number(a.ev.allDay) || a.ev.s - b.ev.s || a.ev.id.localeCompare(b.ev.id));
  const laneEnds: number[] = [];
  return items.map((it) => {
    let lane = laneEnds.findIndex((end) => end < it.c0);
    if (lane === -1) { lane = laneEnds.length; laneEnds.push(it.c1); } else laneEnds[lane] = it.c1;
    return { ev: it.ev, c0: it.c0, c1: it.c1, lane, clipL: it.clipL, clipR: it.clipR };
  });
}

export function eventsOnDay(events: CalEvent[], day: number): CalEvent[] {
  return events
    .filter((ev) => ev.e > day * MIN_DAY && ev.s < (day + 1) * MIN_DAY)
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.s - b.s || a.id.localeCompare(b.id));
}
