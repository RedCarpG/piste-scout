import { grades } from './grades.ts';
import { addDays, crowd, parisDay } from './crowd.ts';
import type { Calendar, CrowdLevel } from './crowd.ts';
import { fit } from './fit.ts';
import type { Rider, Verdict } from './fit.ts';
import { coloured, matchLifts, matchPistes } from './match.ts';
import { crowdText, fitText } from './text.ts';
import { placeOfLifts, places } from './places.ts';
import { entranceLifts } from './route.ts';
import { NOTICE, noticeText, notices } from './notices.ts';
import { gust, nextDay, sky, windFrom } from './sky.ts';
import { passes } from './passes.ts';
import { photos } from './photos.ts';
import { services } from './services.ts';
import { transit } from './transit.ts';
import { spotsOf } from './spots.ts';
import type { Lang } from './text.ts';
import type { Difficulty, Grooming, OpenState, PisteStatus, Resort, Snapshot, Sourced, TerrainFile, TerrainPiste } from './types.ts';

export type Origin = Omit<Extract<Sourced<unknown>, { ok: true }>, 'data'> | Extract<Sourced<unknown>, { ok: false }>;
export interface PisteRow {
  name: string; difficulty: Difficulty | null; state: OpenState; grooming: Grooming; verdict: Verdict; reasons: string[];
  /** What a piste to avoid is avoided for, if it shows on the terrain. */
  issue: 'steep' | 'flat' | null;
  /** Ids of the runs on the map. */
  runs: string[];
}
export interface CrowdRow { date: string; level: CrowdLevel; reasons: string[] }

export const origin = (s: Sourced<unknown>): Origin => {
  if (!s.ok) return s;
  const { data: _, ...rest } = s;
  return rest;
};
export const isRunning = (s: OpenState) => s === 'open' || s === 'scheduled';

const row = (rider: Rider, status: PisteStatus, t: TerrainPiste[], lang: Lang): PisteRow => {
  const f = fit(rider, status, t), why = f.verdict === 'avoid' ? f.reasons.map((x) => x.code) : [];
  const colours = new Set(t.map((x) => x.difficulty));
  return { ...status, difficulty: status.difficulty ?? (colours.size === 1 ? t[0]!.difficulty : null), verdict: f.verdict, reasons: f.reasons.map((x) => fitText(x, lang)), issue: why.includes('steepest') ? 'steep' : why.includes('flat') ? 'flat' : null, runs: t.map((x) => x.id) };
};
const order: Record<Verdict, number> = { good: 0, ok: 1, avoid: 2, unknown: 3 };
const best = (a: PisteRow, b: PisteRow) => +isRunning(b.state) - +isRunning(a.state) || order[a.verdict] - order[b.verdict] || a.name.localeCompare(b.name);

/** Named pistes of the map, for a resort without a report: how they suit the rider, but not whether they are open. */
function mapRows(terrain: TerrainFile, rider: Rider, lang: Lang): PisteRow[] {
  const groups = Map.groupBy(terrain.pistes.filter((p) => p.name && p.difficulty), (p) => `${p.name} ${p.difficulty}`);
  return [...groups.values()].map((t) => row(rider, { name: t[0]!.name, difficulty: t[0]!.difficulty, state: 'unknown', grooming: 'unknown' }, t, lang)).sort(best);
}

export function pisteRows(r: Resort, s: Snapshot, terrain: TerrainFile, rider: Rider, lang: Lang): PisteRow[] {
  if (!s.detail.ok) return [];
  return matchPistes(s.detail.data.pistes, terrain.pistes, r)
    .map(({ status, terrain: t }) => row(rider, status, t, lang))
    .sort(best);
}

export function crowdDays(r: Resort, s: Snapshot, calendar: Calendar, days = 7, today = parisDay()) {
  const hours = s.weather.ok && !s.weather.stale ? s.weather.data : undefined;
  const d = s.summary.ok ? s.summary.data : null;
  const lifts = d && d.liftsOpen !== null && d.liftsTotal !== null ? { open: d.liftsOpen, total: d.liftsTotal } : undefined;
  // How many lifts run is only known for today.
  return Array.from({ length: days }, (_, i) => crowd(r, addDays(today, i), { calendar, hours, lifts: i === 0 ? lifts : undefined }));
}

/** Line on the map -> the entrance whose part of the resort it is in. Null when the resort is shown whole. */
export function partsOf(r: Resort, terrain: TerrainFile): Record<string, number> | null {
  if (!r.parts) return null;
  const { bearing, cuts, entrances } = r.parts, a = (bearing * Math.PI) / 180, kx = 111_320 * Math.cos((r.lat * Math.PI) / 180);
  const along = ([lon, lat]: readonly [number, number]) => (lon - r.lon) * kx * Math.sin(a) + (lat - r.lat) * 110_574 * Math.cos(a);
  return Object.fromEntries([...terrain.pistes, ...terrain.lifts].map((l) => { const m = (along(l.line[0]!) + along(l.line.at(-1)!)) / 2; return [l.id, entrances[cuts.filter((c) => m > c).length]!]; }));
}

/** Everything one screen needs about a resort. */
export function report(r: Resort, s: Snapshot, terrain: TerrainFile, calendar: Calendar, rider: Rider, lang: Lang) {
  const crowds = crowdDays(r, s, calendar), spots = places(r, s.detail.ok ? coloured(s.detail.data.pistes, terrain, r) : terrain), next = s.weather.ok ? nextDay(s.weather.data) : [];
  const shown = {
    resort: { id: r.id, name: r.name, group: r.shared?.name ?? '', website: r.website, bulletins: s.detail.ok ? [] : r.bulletins ?? [], view: r.view, baseM: r.baseM, summitM: r.summitM },
    rider,
    cameras: r.cameras,
    /** The ski bus and the trains of the next days, and the stops on the map. */
    transit: transit(r.id, lang, undefined, s.trains),
    /** What the lift pass costs, and how to buy it. */
    pass: passes(r.id, lang),
    /** Where to rent boards and skis, and what else there is to do. */
    services: services(r.id, lang),
    /** Photos of entrances, stations and stops, see src/photos.ts for the names they go by. */
    photos: photos(r.id),
    /** Steps and words for the row of figures. */
    grades: grades(s.summary.ok ? s.summary.data : null, s.avalanche.ok ? s.avalanche.data : null, next, crowds[0]!.level),
    summary: { origin: origin(s.summary), data: s.summary.ok ? s.summary.data : null },
    avalanche: { origin: origin(s.avalanche), data: s.avalanche.ok ? s.avalanche.data : null },
    weather: { origin: origin(s.weather), data: s.weather.ok ? s.weather.data : null },
    /** The forecast hours of the next 24. */
    next,
    /** What falls this hour, or null. */
    sky: sky(s.weather, r.baseM, r.summitM), gustKmh: gust(s.weather), windFromDeg: windFrom(s.weather),
    /** Gusts from here on are marked: high lifts may stop. */
    gustLimitKmh: NOTICE.gustKmh,
    detail: origin(s.detail),
    dayOver: s.detail.ok && !!s.detail.data.over,
    /** Without a report: the pistes of the map, all with state `unknown`. */
    pistes: s.detail.ok ? pisteRows(r, s, terrain, rider, lang) : mapRows(terrain, rider, lang),
    lifts: s.detail.ok ? matchLifts(s.detail.data.lifts, terrain.lifts, r).map((m) => ({ ...m.status, line: m.terrain?.id ?? null })) : [],
    /** Ways down that are no pistes, where the map shows some: where to read whether they are open, and about their dangers. */
    offPiste: r.offPiste ? { status: r.offPiste.status, guide: r.offPiste.guide } : null,
    /** Where people arrive, with the lift to take first. */
    entrances: r.entrances.map((e, i) => { const all = entranceLifts(r, terrain, i), l = all[0]!; return { name: e.name, kind: e.kind, at: l.line[0]!, bottomM: l.bottomM, lifts: all.map((x) => x.id), ...placeOfLifts(spots, all) }; }),
    /** Where lifts and pistes meet, with what leads there and away from there, open or not. */
    places: spots,
    parts: partsOf(r, terrain),
    notices: notices(s, crowds).map((n) => noticeText(n, lang)),
    crowd: crowds.map((c): CrowdRow => ({ date: c.date, level: c.level, reasons: c.reasons.map((x) => crowdText(x, lang)) })),
  };
  /** What a link can lead to, see src/spots.ts. */
  return { ...shown, spots: spotsOf(shown, terrain) };
}
export type Report = ReturnType<typeof report>;
