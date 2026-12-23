import type { GetJson } from './http.ts';
import type { Detail, OpenState, Resort, Snapshot, Sourced } from './types.ts';
import * as liftradar from './sources/liftradar.ts';
import * as openmeteo from './sources/openmeteo.ts';
import * as openpiste from './sources/openpiste.ts';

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
const update = (old: Detail, now: Detail): Detail => ({ lifts: newer(old.lifts, now.lifts), pistes: newer(old.pistes, now.pistes) });

export async function collect(r: Resort, get: GetJson, last?: Snapshot): Promise<Snapshot> {
  const lr = liftradar.resortUrl(r.liftradar);
  const detail = async (): Promise<Snapshot['detail']> => {
    const [first, second] = await Promise.all([
      read(get, 'open-piste', openpiste.url(r.openpiste), openpiste.parse),
      read(get, 'LiftRadar', liftradar.detailsUrl(r.liftradar), liftradar.parseDetails),
    ]);
    if (first.ok && second.ok) return when(second) > when(first) ? { ...second, source: 'LiftRadar + open-piste', data: update(first.data, second.data) } : first;
    if (first.ok) return first;
    if (second.ok) return second;
    const error = first.error === second.error ? first.error : `${first.error}; ${second.error}`;
    return fallback(last?.detail, error) ?? { ok: false, source: 'open-piste and LiftRadar', url: first.url, error };
  };
  // One after the other: both come from the same file, so the second read is served from the cache.
  const summary = await read(get, 'LiftRadar', lr, liftradar.parseSummary, last?.summary);
  const [avalanche, det, weather] = await Promise.all([
    read(get, 'Météo-France via LiftRadar', lr, liftradar.parseAvalanche, last?.avalanche),
    detail(),
    read(get, 'Open-Meteo', openmeteo.url(r), openmeteo.parse, last?.weather),
  ]);
  return { resort: r.id, summary, avalanche, detail: det, weather };
}
