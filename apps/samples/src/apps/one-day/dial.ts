/** The page is the day. It starts when the doors open, and each stretch of it is one hour. */
export const OPENS = 8;

/** Where on the page each hour begins, as scroll positions in order. The last one is closing time. */
export type Stops = readonly number[];

/** The time at a scroll position, in whole minutes since midnight. */
export function timeAt(scroll: number, stops: Stops): number {
  const last = stops.length - 1;
  if (scroll >= stops[last]!) return (OPENS + last) * 60;
  const hour = Math.max(0, stops.findLastIndex((stop) => stop <= scroll));
  const share = Math.max(0, scroll - stops[hour]!) / (stops[hour + 1]! - stops[hour]!);
  return (OPENS + hour) * 60 + Math.round(share * 60);
}

/** The scroll position at a time: `timeAt` the other way round. */
export function scrollAt(minutes: number, stops: Stops): number {
  const last = stops.length - 1;
  const hours = Math.min(last, Math.max(0, minutes / 60 - OPENS));
  const hour = Math.min(last - 1, Math.floor(hours));
  return stops[hour]! + (hours - hour) * (stops[hour + 1]! - stops[hour]!);
}

/** An hour hand turns half a degree a minute, and a minute hand six. */
export const hourAngle = (minutes: number) => minutes / 2;
export const minuteAngle = (minutes: number) => minutes * 6;

/** A ring is open at the hour its talk begins. The hour hand picks it up there and takes it along. */
export const ringAngle = (hour: number, minutes: number) => hourAngle(Math.max(hour * 60, minutes));

/** A point on the face, for an angle clockwise from twelve. Rounded, so server and browser agree. */
export function onFace(radius: number, degrees: number): [number, number] {
  const turn = (degrees * Math.PI) / 180;
  return [Number((radius * Math.sin(turn)).toFixed(3)), Number((-radius * Math.cos(turn)).toFixed(3))];
}

/** A flat ring round the middle, with a gap at twelve. */
export function ringPath(inner: number, outer: number, gap: number): string {
  const [from, to] = [gap / 2, 360 - gap / 2];
  const at = (radius: number, degrees: number) => onFace(radius, degrees).join(' ');
  return `M${at(outer, from)}A${outer} ${outer} 0 1 1 ${at(outer, to)}L${at(inner, to)}A${inner} ${inner} 0 1 0 ${at(inner, from)}Z`;
}
