import type { GetJson } from './http.ts';
import type { Detail, OpenState, Resort, Snapshot, Sourced, Summary } from './types.ts';
import * as liftradar from './sources/liftradar.ts';
import * as openmeteo from './sources/openmeteo.ts';
import * as openpiste from './sources/openpiste.ts';
import * as sncf from './sources/sncf.ts';
import { stationsOf } from './transit.ts';

type Parse<T> = (body: unknown) => { data: T; reportedAt: string | null };

const DAY = 86_400_000;
/** The last good value, marked stale. Older than a day it would mislead more than it helps. */
function fallback<T>(last: Sourced<T> | undefined, error: string): Sourced<T> | null {
  return last?.ok && Date.now() - Date.parse(last.readAt) < DAY ? { ...last, stale: true, error } : null;
}

/** Read one source, or fall back. */
async function read<T>(get: GetJson, source: string, url: string, parse: Parse<T>, last?: Sourced<T>): Promise<Sourced<T>> {
  try {
    const { body, at } = await get(url);
    return { ok: true, source, url, readAt: at, stale: false, ...parse(body) };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    return fallback(last, error) ?? { ok: false, source, url, error };
  }
}

const when = (s: { reportedAt: string | null; readAt: string }) => Date.parse(s.reportedAt ?? s.readAt);
/** Both sources copy the names from the same bulletins, so only case, accents and spaces can differ. */
const key = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** What the newer list says is open, put into the older one, which also knows the grooming. Names that occur twice keep their state. */
function newer<T extends { name: string; state: OpenState }>(old: T[], now: T[]): T[] {
  const before = Map.groupBy(old, (x) => key(x.name)), after = Map.groupBy(now, (x) => key(x.name));
  return [
    ...old.map((x) => {
      const k = key(x.name), found = after.get(k);
      return found?.length === 1 && before.get(k)!.length === 1 && found[0]!.state !== 'unknown' ? { ...x, state: found[0]!.state } : x;
    }),
    ...now.filter((x) => !before.has(key(x.name))),
  ];
}
/** The day and the clock in the resorts' own time. */
const paris = (ms: number) => { const [day = '', clock = ''] = new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).split(' '); return { day, clock: clock.slice(0, 5) }; };
/** When the skiing day ends, if the list gives hours: the time by which three lifts in four have stopped. A village gondola or a floodlit piste runs into the night without the resort being open. */
const lastLift = (d: Detail) => { const ends = d.lifts.flatMap((l) => (l.hours ? [l.hours[1]] : [])).sort(); return ends.length ? ends[Math.ceil(ends.length * 0.75) - 1]! : null; };
/**
 * Once the lifts have stopped, the day is over: what was only planned did not open, and the list is marked as the day's last.
 * Without hours nobody can tell, and the list stays as it was reported.
 */
function settle(d: Sourced<Detail>, end: string | null, now: number): Sourced<Detail> {
  if (!d.ok || !end) return d;
  const then = paris(when(d)), at = paris(now);
  if (!(at.day > then.day || (at.day === then.day && at.clock > end))) return d;
  const shut = <T extends { state: OpenState }>(x: T): T => (x.state === 'scheduled' ? { ...x, state: 'closed' } : x);
  return { ...d, data: { lifts: d.data.lifts.map(shut), pistes: d.data.pistes.map(shut), over: true } };
}
const update = (old: Detail, now: Detail): Detail => ({ lifts: newer(old.lifts, now.lifts), pistes: newer(old.pistes, now.pistes) });
const within = <T extends { name: string }>(all: T[], some: T[]): T[] => { const names = new Set(some.map((x) => key(x.name))); return all.filter((x) => names.has(key(x.name))); };

/** The report of a whole valley, with the lifts and pistes of one place in it counted from its own list. */
function ownCounts(whole: Snapshot['summary'], detail: Snapshot['detail']): Snapshot['summary'] {
  if (!whole.ok || whole.data.state === 'no_report') return whole;
  const none = { liftsOpen: null, liftsTotal: null, pistesOpen: null, pistesTotal: null };
  if (!detail.ok) return { ...whole, data: { ...whole.data, ...none } };
  const { lifts, pistes } = detail.data, runs = (xs: { state: OpenState }[]) => xs.filter((x) => x.state === 'open' || x.state === 'scheduled').length, liftsOpen = runs(lifts);
  const state: Summary['state'] = lifts.length && lifts.every((l) => l.state === 'closed') ? 'closed' : whole.data.state;
  return { ...whole, stale: whole.stale || detail.stale, data: { ...whole.data, state, liftsOpen, liftsTotal: lifts.length, ...(pistes.length ? { pistesOpen: runs(pistes), pistesTotal: pistes.length } : { pistesOpen: null, pistesTotal: null }) } };
}

export async function collect(r: Resort, get: GetJson, last?: Snapshot, now = Date.now()): Promise<Snapshot> {
  const lr = liftradar.resortUrl(r.liftradar), sectors = r.shared?.sectors, stations = stationsOf(r.id);
  const lists = async (): Promise<Snapshot['detail']> => {
    const [first, second] = await Promise.all([
      read(get, 'open-piste', openpiste.url(r.openpiste), (body) => openpiste.parse(body, sectors)),
      read(get, 'LiftRadar', liftradar.detailsUrl(r.liftradar), liftradar.parseDetails),
    ]);
    // LiftRadar does not say which part of a valley a lift is in, so there it only updates what open-piste lists.
    if (sectors && second.ok && first.ok) second.data = { lifts: within(second.data.lifts, first.data.lifts), pistes: within(second.data.pistes, first.data.pistes) };
    if (first.ok && second.ok) {
      // In the evening open-piste reports the night: everything closed, or tomorrow's plan. The last list from while the lifts ran says more about the day.
      const end = lastLift(first.data), late = paris(when(first)), day = paris(when(second));
      if (end && late.clock > end && day.day === late.day && day.clock <= end) return settle({ ...second, source: 'LiftRadar + open-piste', data: update(first.data, second.data) }, end, Math.max(now, when(first)));
    }
    if (first.ok && second.ok) return when(second) > when(first) ? { ...second, source: 'LiftRadar + open-piste', data: update(first.data, second.data) } : first;
    if (first.ok) return first;
    if (second.ok && !sectors) return second;
    const error = second.ok || first.error === second.error ? first.error : `${first.error}; ${second.error}`;
    return fallback(last?.detail, error) ?? { ok: false, source: 'open-piste and LiftRadar', url: first.url, error };
  };
  const detail = async () => { const d = await lists(); return d.ok && !d.data.over ? settle(d, lastLift(d.data), now) : d; };
  // One after the other: both come from the same file, so the second read is served from the cache.
  const summary = await read(get, 'LiftRadar', lr, (body) => liftradar.parseSummary(body, r), last?.summary);
  const [avalanche, det, weather, trains] = await Promise.all([
    read(get, 'Météo-France via LiftRadar', lr, liftradar.parseAvalanche, last?.avalanche),
    detail(),
    read(get, 'Open-Meteo', openmeteo.url(r), openmeteo.parse, last?.weather),
    stations.length ? read(get, 'SNCF', sncf.TRAINS, (body) => sncf.parse(body, stations), last?.trains) : undefined,
  ]);
  return { resort: r.id, summary: sectors ? ownCounts(summary, det) : summary, avalanche, detail: det, weather, ...(trains && { trains }) };
}
