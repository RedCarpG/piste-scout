// The public website: the same functions as web/api.js, worked out in the visitor's browser because there is no server.
// scripts/build-site.ts puts this in place of web/api.js.
import { collect } from './collect.ts';
import { parisDay } from './crowd.ts';
import type { Calendar, CrowdLevel } from './crowd.ts';
import type { Rider } from './fit.ts';
import type { GetJson } from './http.ts';
import { report as build } from './report.ts';
import { planRoute } from './route.ts';
import { RESORTS } from './resorts.ts';
import { TRAINS } from './sources/sncf.ts';
import type { Lang } from './text.ts';
import type { Resort, Snapshot, TerrainFile } from './types.ts';

const HOUR = 3_600_000;
/** open-piste cannot be read from other websites, so a scheduled job saves it four times a day. The longest gap is 8 hours. */
const SAVED = 'https://open-piste.raed.workers.dev/resorts/', SAVED_MAX = 14 * HOUR;

export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void }
interface Kept { at: number; body: unknown }

const load = <T>(store: Store, key: string): T | null => { try { return JSON.parse(store.getItem(key) ?? 'null') as T | null; } catch { return null; } };
/** A full or blocked store only costs the visitor a slower next visit. */
const save = (store: Store, key: string, value: unknown) => { try { store.setItem(key, JSON.stringify(value)); } catch { /* see above */ } };

/** Reads each source at most once an hour per visitor, as the sources ask. */
export function browserGetter(store: Store, base: string, fetcher: typeof fetch, now = Date.now): GetJson {
  const running = new Map<string, Promise<Kept>>();
  const json = async (url: string) => {
    const res = await fetcher(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json() as unknown;
  };
  const read = async (url: string): Promise<Kept> => {
    if (url.startsWith(SAVED)) {
      const saved = await json(`${base}status/${url.slice(SAVED.length)}.json`) as Kept;
      if (!(now() - saved.at < SAVED_MAX)) throw new Error('saved copy is too old');
      return saved;
    }
    if (url === TRAINS) return { at: now(), body: await json(`${base}status/trains.json`) };
    const key = `piste-scout ${url}`, old = load<Kept>(store, key);
    if (old && now() - old.at < HOUR) return old;
    const next = { at: now(), body: await json(url) };
    save(store, key, next);
    return next;
  };
  return async (url) => {
    if (!running.has(url)) running.set(url, read(url).finally(() => running.delete(url)));
    const { at, body } = await running.get(url)!;
    return { body, at: new Date(at).toISOString() };
  };
}

export function site(store: Store, base: string, fetcher: typeof fetch) {
  const get = browserGetter(store, base, fetcher), files = new Map<string, Promise<unknown>>(), seen = new Map<string, Snapshot>();
  const file = <T>(path: string) => {
    if (!files.has(path)) files.set(path, fetcher(base + path).then((r) => { if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return r.json(); }).catch((e: unknown) => { files.delete(path); throw e; }));
    return files.get(path)! as Promise<T>;
  };
  const find = (id: string): Resort => { const r = RESORTS.find((x) => x.id === id); if (!r) throw new Error('unknown resort'); return r; };
  const noteKey = (id: string) => `piste-scout crowd ${id} ${parisDay()}`;
  return {
    here: true,
    resorts: async () => ({ defaults: {} as Record<string, unknown>, resorts: RESORTS.map(({ id, name, region, shared }) => ({ id, name, region, group: shared?.name ?? '' })) }),
    terrain: (id: string) => file<TerrainFile>(`terrain/${find(id).id}.json`),
    async report(id: string, rider: Rider, lang: Lang) {
      const r = find(id), key = `piste-scout last ${id}`, last = load<Snapshot>(store, key) ?? undefined;
      const [s, terrain, calendar] = await Promise.all([collect(r, get, last), file<TerrainFile>(`terrain/${id}.json`), file<Calendar>('school-holidays.json')]);
      seen.set(id, s);
      save(store, key, { ...s, trains: undefined }); // The trains are long, and the store is small.
      return { ...build(r, s, terrain, calendar, rider, lang), noted: load<CrowdLevel>(store, noteKey(id)) };
    },
    async route(id: string, rider: Rider, stops: string[]) {
      const r = find(id);
      return planRoute(r, seen.get(id) ?? await collect(r, get), await file<TerrainFile>(`terrain/${id}.json`), rider, stops);
    },
    /** Kept in this browser only. */
    async note(id: string, actual: CrowdLevel) { store.setItem(noteKey(find(id).id), JSON.stringify(actual)); },
  };
}
