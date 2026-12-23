import { addDays, crowd, parisDay } from './crowd.ts';
import type { Calendar, CrowdLevel } from './crowd.ts';
import { fit } from './fit.ts';
import type { Rider, Verdict } from './fit.ts';
import { matchLifts, matchPistes } from './match.ts';
import { crowdText, fitText } from './text.ts';
import type { Lang } from './text.ts';
import type { Difficulty, Grooming, OpenState, Resort, Snapshot, Sourced, TerrainFile } from './types.ts';

export type Origin = Omit<Extract<Sourced<unknown>, { ok: true }>, 'data'> | Extract<Sourced<unknown>, { ok: false }>;
export interface PisteRow {
  name: string; difficulty: Difficulty | null; state: OpenState; grooming: Grooming; verdict: Verdict; reasons: string[];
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

export function pisteRows(r: Resort, s: Snapshot, terrain: TerrainFile, rider: Rider, lang: Lang): PisteRow[] {
  if (!s.detail.ok) return [];
  const order: Record<Verdict, number> = { good: 0, ok: 1, avoid: 2, unknown: 3 };
  return matchPistes(s.detail.data.pistes, terrain.pistes, r)
    .map(({ status, terrain: t }) => {
      const f = fit(rider, status, t);
      return { ...status, verdict: f.verdict, reasons: f.reasons.map((x) => fitText(x, lang)), runs: t.map((x) => x.id) };
    })
    .sort((a, b) => +isRunning(b.state) - +isRunning(a.state) || order[a.verdict] - order[b.verdict] || a.name.localeCompare(b.name));
}

export function crowdDays(r: Resort, s: Snapshot, calendar: Calendar, days = 7, today = parisDay()) {
  const hours = s.weather.ok && !s.weather.stale ? s.weather.data : undefined;
  const d = s.summary.ok ? s.summary.data : null;
  const lifts = d && d.liftsOpen !== null && d.liftsTotal !== null ? { open: d.liftsOpen, total: d.liftsTotal } : undefined;
  // How many lifts run is only known for today.
  return Array.from({ length: days }, (_, i) => crowd(r, addDays(today, i), { calendar, hours, lifts: i === 0 ? lifts : undefined }));
}

/** Everything one screen needs about a resort. */
export function report(r: Resort, s: Snapshot, terrain: TerrainFile, calendar: Calendar, rider: Rider, lang: Lang) {
  return {
    resort: { id: r.id, name: r.name, website: r.website },
    rider,
    summary: { origin: origin(s.summary), data: s.summary.ok ? s.summary.data : null },
    avalanche: { origin: origin(s.avalanche), data: s.avalanche.ok ? s.avalanche.data : null },
    weather: { origin: origin(s.weather), data: s.weather.ok ? s.weather.data : null },
    detail: origin(s.detail),
    pistes: pisteRows(r, s, terrain, rider, lang),
    lifts: s.detail.ok ? matchLifts(s.detail.data.lifts, terrain.lifts, r).map((m) => ({ ...m.status, line: m.terrain?.id ?? null })) : [],
    crowd: crowdDays(r, s, calendar).map((c): CrowdRow => ({ date: c.date, level: c.level, reasons: c.reasons.map((x) => crowdText(x, lang)) })),
  };
}
export type Report = ReturnType<typeof report>;
