import type { Avalanche, Detail, Difficulty, OpenState, Summary } from '../types.ts';
import { arr, num, obj, str } from './read.ts';

export const resortUrl = (id: string) => `https://liftradar.eu/json/fr/${id}.json`;
export const detailsUrl = (id: string) => `https://liftradar.eu/json/fr/${id}.details.json`;

/** Resorts mistype: Valberg gave 3740 cm on 24 December 2026. Nobody can tell what was meant, so such a depth counts as missing. */
const MAX_DEPTH_CM = 1000;
const depth = (v: unknown) => { const cm = num(v); return cm !== null && cm >= 0 && cm <= MAX_DEPTH_CM ? cm : null; };

export function parseSummary(body: unknown): { data: Summary; reportedAt: string | null } {
  const d = obj(body), snow = obj(d.snow), lifts = obj(d.lifts), slopes = obj(d.slopes);
  if (d.status !== 'open' && d.status !== 'closed' && d.status !== 'no_report') throw new Error('unexpected format');
  const none = d.status === 'no_report'; // LiftRadar writes 0 open lifts here, which would read as "all closed"
  return {
    reportedAt: str(d.lifts_updated_at),
    data: {
      state: d.status,
      snowSummitCm: depth(snow.mountain_cm),
      snowBaseCm: depth(snow.valley_cm),
      lastSnowfall: str(snow.last_snowfall),
      liftsOpen: none ? null : num(lifts.open),
      liftsTotal: num(lifts.total),
      pistesOpen: none ? null : num(slopes.open),
      pistesTotal: num(slopes.total),
    },
  };
}

export function parseAvalanche(body: unknown): { data: Avalanche; reportedAt: string | null } {
  const a = obj(obj(body).avalanche), level = num(a.danger_level);
  if (level === null) throw new Error('no avalanche bulletin');
  return {
    reportedAt: str(a.published_at),
    data: {
      level,
      massif: str(a.region),
      validUntil: str(a.valid_until),
      bands: arr(a.ratings).map(obj).map((r) => ({
        level: str(r.level) ?? 'unknown', fromM: num(r.lower_bound), toM: num(r.upper_bound),
      })),
    },
  };
}

const COLOURS: Record<string, Difficulty> = { green: 'green', blue: 'blue', red: 'red', black: 'black' };
const state = (v: unknown): OpenState => (v === 'open' || v === 'closed' ? v : v === 'preparation' ? 'on_hold' : 'unknown');

export function parseDetails(body: unknown): { data: Detail; reportedAt: string | null } {
  const d = obj(body);
  if (!Array.isArray(d.lifts) && !Array.isArray(d.slopes)) throw new Error('no list of lifts and pistes');
  return {
    // Many resorts give no time of their own; then it is when LiftRadar read the bulletin.
    reportedAt: str(d.updated_at) ?? str(d.fetched_at),
    data: {
      lifts: arr(d.lifts).map(obj).map((l) => ({ name: str(l.name) ?? '?', type: str(l.type), state: state(l.status) })),
      pistes: arr(d.slopes).map(obj).map((p) => ({
        name: str(p.name) ?? '?',
        difficulty: COLOURS[str(p.color) ?? str(p.colour) ?? ''] ?? null,
        state: state(p.status),
        grooming: 'unknown',
      })),
    },
  };
}
