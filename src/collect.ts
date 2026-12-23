import type { GetJson } from './http.ts';
import type { Resort, Snapshot, Sourced } from './types.ts';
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

export async function collect(r: Resort, get: GetJson, last?: Snapshot): Promise<Snapshot> {
  const lr = liftradar.resortUrl(r.liftradar);
  const detail = async (): Promise<Snapshot['detail']> => {
    const first = await read(get, 'open-piste', openpiste.url(r.openpiste), openpiste.parse);
    if (first.ok) return first;
    const second = await read(get, 'LiftRadar', liftradar.detailsUrl(r.liftradar), liftradar.parseDetails);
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
