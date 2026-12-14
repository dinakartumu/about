/**
 * The music behind a photo set: which stretches of Last.fm history to read,
 * and how to fold several stretches into one ranking.
 *
 * A set with a walk map reads only the walks on it — the music that was
 * actually playing while walking. Without one, a short trip reads every play from its first photo day to its last. A set
 * gathered over months (or years) would turn that into everyday listening, so
 * it reads only the days photos were taken. Days are UTC calendar days, the
 * same day boundary the photo timestamps use.
 */
import type { TopItem } from './rewind';

/** Longest span, in days, still treated as one trip. */
export const TRIP_MAX_DAYS = 21;

export interface Window {
  from: string;
  to: string;
}

const DAY_MS = 86_400_000;

function dayWindow(day: string, days = 1): Window {
  const start = Date.parse(`${day}T00:00:00.000Z`);
  return {
    from: new Date(start).toISOString(),
    to: new Date(start + days * DAY_MS - 1).toISOString(),
  };
}

/** The windows to read for a set, from its photos' `taken` timestamps. */
export function soundtrackWindows(taken: (string | undefined)[]): Window[] {
  const days = [...new Set(taken.filter((t): t is string => !!t).map((t) => t.slice(0, 10)))].sort();
  if (!days.length) return [];
  const first = days[0];
  const last = days[days.length - 1];
  const span = Math.round((Date.parse(last) - Date.parse(first)) / DAY_MS) + 1;
  return span <= TRIP_MAX_DAYS ? [dayWindow(first, span)] : days.map((d) => dayWindow(d));
}

/**
 * Overlapping or touching windows joined into one, oldest first, so a play
 * that falls inside two padded walks is never counted twice.
 */
export function mergeWindows(windows: Window[]): Window[] {
  const sorted = [...windows].sort((a, b) => a.from.localeCompare(b.from));
  const out: Window[] = [];
  for (const w of sorted) {
    const last = out[out.length - 1];
    if (last && w.from <= last.to) {
      if (w.to > last.to) last.to = w.to;
    } else out.push({ ...w });
  }
  return out;
}

/**
 * Fold per-window rankings into one: plays summed per item (keyed on name and
 * artist), highest first, ties kept in first-seen order, ranks renumbered.
 */
export function mergeTop(lists: TopItem[][], limit: number): TopItem[] {
  const byKey = new Map<string, TopItem>();
  for (const list of lists) {
    for (const item of list) {
      const key = `${item.name}\u0000${item.detail}`;
      const seen = byKey.get(key);
      if (seen) seen.playcount += item.playcount;
      else byKey.set(key, { ...item });
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.playcount - a.playcount)
    .slice(0, limit)
    .map((item, i) => ({ ...item, rank: i + 1 }));
}
