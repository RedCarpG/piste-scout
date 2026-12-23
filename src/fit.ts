import type { PisteStatus, TerrainPiste } from './types.ts';

export type Discipline = 'snowboard' | 'ski';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export interface Rider { discipline: Discipline; level: Level }
export type Verdict = 'good' | 'ok' | 'avoid' | 'unknown';
export interface Fit { verdict: Verdict; reasons: string[] }

/** Provisional limits, not taken from any standard. Adjust them against runs you know. */
export const LIMITS = {
  /** Steepest 50 m a rider of this level should meet, in percent. */
  maxPct: { beginner: 25, intermediate: 45, advanced: Infinity } satisfies Record<Level, number>,
  /** Steepest 50 m that makes a run interesting for an advanced rider. */
  steepPct: 45,
  /** A flat this long means walking on a snowboard. */
  flatM: 100,
};

const top = (xs: number[]) => xs.reduce((a, b) => Math.max(a, b), 0);

export function fit(rider: Rider, status: PisteStatus, terrain: TerrainPiste[]): Fit {
  if (!terrain.length) return { verdict: 'unknown', reasons: ['not matched to the map, slope unknown'] };
  const maxPct = top(terrain.map((t) => t.maxPct)), flatM = top(terrain.map((t) => t.flatM));
  const bad: string[] = [], good: string[] = [], notes: string[] = [];
  if (maxPct > LIMITS.maxPct[rider.level]) bad.push(`steepest part ${maxPct}%`);
  if (flatM >= LIMITS.flatM) {
    if (rider.discipline === 'snowboard') bad.push(`${flatM} m nearly flat`);
    else notes.push(`${flatM} m nearly flat, needs poling`);
  }
  if (rider.level === 'beginner') {
    if (status.grooming === 'none') bad.push('not groomed');
    else if (status.grooming === 'groomed') good.push('groomed');
    if (!bad.length) good.push(`never steeper than ${maxPct}%`);
  }
  if (rider.level === 'advanced' && maxPct >= LIMITS.steepPct) good.push(`steepest part ${maxPct}%`);
  if (rider.level === 'intermediate' && !bad.length) good.push(`steepest part ${maxPct}%`);
  if (bad.length) return { verdict: 'avoid', reasons: [...bad, ...notes] };
  return good.length ? { verdict: 'good', reasons: [...good, ...notes] } : { verdict: 'ok', reasons: [`steepest part ${maxPct}%`, ...notes] };
}
