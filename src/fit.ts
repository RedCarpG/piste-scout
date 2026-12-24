import type { PisteStatus, TerrainPiste } from './types.ts';

export type Discipline = 'snowboard' | 'ski';
/** `any`: nobody in particular, so nothing is judged and no piste is too steep. */
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'any';
export interface Rider { discipline: Discipline; level: Level }
export type Verdict = 'good' | 'ok' | 'avoid' | 'unknown';
export type Reason = { code: 'steepest' | 'gentle'; pct: number } | { code: 'flat' | 'poling'; m: number } | { code: 'groomed' | 'ungroomed' | 'unmatched' };
export interface Fit { verdict: Verdict; reasons: Reason[] }

/** Provisional limits, not taken from any standard. Adjust them against runs you know. */
export const LIMITS = {
  /** Steepest 50 m a rider of this level should meet, in percent. */
  maxPct: { beginner: 25, intermediate: 45, advanced: Infinity, any: Infinity } satisfies Record<Level, number>,
  /** Steepest 50 m that makes a run interesting for an advanced rider. */
  steepPct: 45,
  /** A flat this long means walking on a snowboard. */
  flatM: 100,
};

const top = (xs: number[]) => xs.reduce((a, b) => Math.max(a, b), 0);

export function fit(rider: Rider, status: PisteStatus, terrain: TerrainPiste[]): Fit {
  if (!terrain.length) return { verdict: 'unknown', reasons: [{ code: 'unmatched' }] };
  const maxPct = top(terrain.map((t) => t.maxPct)), flatM = top(terrain.map((t) => t.flatM));
  const bad: Reason[] = [], good: Reason[] = [], notes: Reason[] = [];
  const steepest: Reason = { code: 'steepest', pct: maxPct };
  if (maxPct > LIMITS.maxPct[rider.level]) bad.push(steepest);
  if (flatM >= LIMITS.flatM) {
    if (rider.discipline === 'snowboard') bad.push({ code: 'flat', m: flatM });
    else notes.push({ code: 'poling', m: flatM });
  }
  if (rider.level === 'beginner') {
    if (status.grooming === 'none') bad.push({ code: 'ungroomed' });
    else if (status.grooming === 'groomed') good.push({ code: 'groomed' });
    if (!bad.length) good.push({ code: 'gentle', pct: maxPct });
  }
  if (rider.level === 'advanced' && maxPct >= LIMITS.steepPct) good.push(steepest);
  if (rider.level === 'intermediate' && !bad.length) good.push(steepest);
  if (bad.length) return { verdict: 'avoid', reasons: [...bad, ...notes] };
  return good.length ? { verdict: 'good', reasons: [...good, ...notes] } : { verdict: 'ok', reasons: [steepest, ...notes] };
}
