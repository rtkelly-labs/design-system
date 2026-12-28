/** Where somebody has been, across every app: plain data, so the rules can be tested without a browser. */

export interface Place {
  app: string;
  /** The one thing in it, if it was one thing. */
  item?: string;
  /** What that thing is called, once its app has said. */
  title?: string;
}

export interface Trail {
  /** Oldest first. */
  places: readonly Place[];
  /** Which of them is now. `-1` before the first. */
  at: number;
}

export const NOWHERE: Trail = { places: [], at: -1 };

const KEPT = 50;
const same = (a: Place | undefined, b: Place) => a?.app === b.app && a.item === b.item;

/** Goes on to `place`, and what was ahead is gone, as in a browser. Somewhere already there is only named. */
export function visit({ places, at }: Trail, place: Place): Trail {
  // A title said once does for every visit.
  const title = place.title ?? places.findLast((one) => same(one, place))?.title;
  const named = title ? { ...place, title } : place;
  if (same(places[at], place)) return { places: places.with(at, named), at };
  const kept = [...places.slice(0, at + 1), named].slice(-KEPT);
  return { places: kept, at: kept.length - 1 };
}

/** Gives a place the title its app has said it has, wherever it is in the trail. */
export const name = ({ places, at }: Trail, place: Place): Trail => ({ places: places.map((one) => (same(one, place) ? place : one)), at });

/** What an app was showing last, which its window still shows. */
export const lastIn = ({ places, at }: Trail, app: string): Place =>
  places.slice(0, at + 1).findLast((one) => one.app === app) ?? { app };

/** One back (`-1`) or forward (`1`), or the same trail at either end. */
export const step = (trail: Trail, by: -1 | 1): Trail => (trail.places[trail.at + by] ? { ...trail, at: trail.at + by } : trail);

/** The things that have been opened, newest first and each once, without the one that is open. */
export function recent({ places, at }: Trail, most = 6): readonly Place[] {
  const newest = places.toReversed().filter((one) => one.item && !same(places[at], one));
  return newest.filter((one, i) => newest.findIndex((other) => same(other, one)) === i).slice(0, most);
}
