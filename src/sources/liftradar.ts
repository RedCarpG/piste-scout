import type { Avalanche, Detail, Difficulty, OpenState, Resort, Summary } from '../types.ts';
import { arr, num, obj, str } from './read.ts';

export const resortUrl = (id: string) => `https://liftradar.eu/json/fr/${id}.json`;
export const detailsUrl = (id: string) => `https://liftradar.eu/json/fr/${id}.details.json`;

/** Resorts mistype: Valberg gave 3740 cm on 24 December 2026. Nobody can tell what was meant, so such a depth counts as missing. */
const MAX_DEPTH_CM = 1000;
const depth = (v: unknown) => { const cm = num(v); return cm !== null && cm >= 0 && cm <= MAX_DEPTH_CM ? cm : null; };

/** How far below the resort a place still counts as its base, in metres. */
const BELOW_M = 250;
/**
 * The depth at the base and where it was measured. LiftRadar takes the lowest place in the report, but Les Arcs also reports the
 * town at 800 m that its funicular starts from, where nobody skis. Then it is the lowest place in the lower half of the resort.
 */
function base(snow: Record<string, unknown>, { baseM, summitM }: Heights): { cm: number | null; at: Summary['snowBaseAt'] } {
  const places = arr(snow.stations).map(obj).map((s) => ({ name: str(s.name) ?? '', m: num(s.elevation_m), cm: depth(s.depth_cm) }))
    .filter((s): s is { name: string; m: number; cm: number | null } => s.m !== null).sort((a, b) => a.m - b.m);
  const cm = depth(snow.valley_cm), lowest = places[0], at = (s: { name: string; m: number }) => ({ name: s.name, m: s.m });
  if (!lowest || lowest.m >= baseM - BELOW_M) return { cm, at: lowest && cm !== null && lowest.cm === cm ? at(lowest) : null };
  const used = places.find((s) => s.m >= baseM - BELOW_M && s.m <= (baseM + summitM) / 2 && s.cm !== null);
  return used ? { cm: used.cm, at: at(used) } : { cm: null, at: null };
}

type Heights = Pick<Resort, 'baseM' | 'summitM'>;
export function parseSummary(body: unknown, r: Heights): { data: Summary; reportedAt: string | null } {
  const d = obj(body), snow = obj(d.snow), lifts = obj(d.lifts), slopes = obj(d.slopes);
  if (d.status !== 'open' && d.status !== 'closed' && d.status !== 'no_report') throw new Error('unexpected format');
  const low = base(snow, r), none = d.status === 'no_report'; // LiftRadar writes 0 open lifts here, which would read as "all closed"
  return {
    reportedAt: str(d.lifts_updated_at),
    data: {
      state: d.status,
      snowSummitCm: depth(snow.mountain_cm),
      snowBaseCm: low.cm,
      snowBaseAt: low.at,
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
