import type { Detail, Difficulty, Grooming, OpenState } from '../types.ts';
import { arr, obj, str } from './read.ts';

export const url = (slug: string) => `https://open-piste.raed.workers.dev/resorts/${slug}`;

const STATES: Record<string, OpenState> = {
  open: 'open', scheduled: 'scheduled', on_hold: 'on_hold', delayed: 'on_hold', closed: 'closed', out_of_period: 'closed',
};
const GROOMING: Record<string, Grooming> = { groomed: 'groomed', partially_groomed: 'partial', not_groomed: 'none' };
const clock = (v: unknown) => /^\d\d:\d\d/.exec(str(v) ?? '')?.[0] ?? null;
const COLOURS = new Set(['green', 'blue', 'red', 'black']);

/** Downhill pistes only, of the given sectors or all. Its avalanche level is not used: it can differ from the official bulletin. */
export function parse(body: unknown, sectors?: string[]): { data: Detail; reportedAt: string | null } {
  const here = (x: Record<string, unknown>) => !sectors || sectors.includes(str(x.sector) ?? '');
  const d = obj(body), lifts = arr(d.lifts).map(obj).filter((l) => here(l) && l.lift_type !== 'elevator'), pistes = arr(d.pistes).map(obj).filter(here);
  if (!lifts.length && !pistes.length) throw new Error('no list of lifts and pistes');
  return {
    reportedAt: str(d.pistes_updated_at) ?? str(d.lifts_updated_at),
    data: {
      lifts: lifts.map((l) => {
        const from = clock(l.opening_time), to = clock(l.closing_time);
        return { name: str(l.name) ?? '?', type: str(l.lift_type), state: STATES[str(l.status) ?? ''] ?? 'unknown', ...(from && to && from < to ? { hours: [from, to] as [string, string] } : {}) };
      }),
      pistes: pistes.filter((p) => p.activity_type === 'downhill').map((p) => ({
        name: str(p.name) ?? '?',
        difficulty: COLOURS.has(str(p.difficulty) ?? '') ? (p.difficulty as Difficulty) : null,
        state: STATES[str(p.status) ?? ''] ?? 'unknown',
        grooming: GROOMING[str(p.grooming) ?? ''] ?? 'unknown',
      })),
    },
  };
}
