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
  /** The thing each app is showing, which going back in another does not change. */
  shown: Readonly<Record<string, Place>>;
}

export const NOWHERE: Trail = { places: [], at: -1, shown: {} };

const KEPT = 50;
const showing = (shown: Trail['shown'], place: Place) => (place.item ? { ...shown, [place.app]: place } : shown);
const same = (a: Place | undefined, b: Place) => a?.app === b.app && a.item === b.item;

/** Goes on to `place`, and what was ahead is gone, as in a browser. Somewhere already there is only named. */
export function visit({ places, at, shown }: Trail, place: Place): Trail {
  // A title said once does for every visit.
  const title = place.title ?? places.findLast((one) => same(one, place))?.title;
  const named = title ? { ...place, title } : place;
  if (same(places[at], place)) return { places: places.with(at, named), at, shown: showing(shown, named) };
  const kept = [...places.slice(0, at + 1), named].slice(-KEPT);
  return { places: kept, at: kept.length - 1, shown: showing(shown, named) };
}

/** Gives a place the title its app has said it has, wherever it is in the trail. */
export const name = ({ places, at, shown }: Trail, place: Place): Trail => ({
  places: places.map((one) => (same(one, place) ? place : one)),
  at,
  shown: same(shown[place.app], place) ? showing(shown, place) : shown,
});

/** What an app's window is showing. */
export const lastIn = ({ shown }: Trail, app: string): Place => shown[app] ?? { app };

/** A closed app starts afresh, so it is no longer at anything. */
export const leave = (trail: Trail, app: string): Trail => ({ ...trail, shown: Object.fromEntries(Object.entries(trail.shown).filter(([id]) => id !== app)) });

/**
 * An app would not go to `place`. Its window is in front all the same, with what it was showing `before`.
 * What has been closed since stays closed, and somebody who has gone on elsewhere stays there.
 */
export function refuse(now: Trail, before: Trail, place: Place): Trail {
  if (!same(now.places[now.at], place)) return now;
  return visit({ ...before, shown: leave(now, place.app).shown }, lastIn(before, place.app));
}

/** One back (`-1`) or forward (`1`), or the same trail at either end. */
export function step(trail: Trail, by: -1 | 1): Trail {
  const at = trail.at + by;
  const place = trail.places[at];
  return place ? { ...trail, at, shown: showing(trail.shown, place) } : trail;
}

/** The things that have been opened, newest first and each once, without the one that is open. */
export function recent({ places, at }: Trail, most = 6): readonly Place[] {
  const newest = places.toReversed().filter((one) => one.item && !same(places[at], one));
  return newest.filter((one, i) => newest.findIndex((other) => same(other, one)) === i).slice(0, most);
}
