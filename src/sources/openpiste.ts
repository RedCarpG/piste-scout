import type { Detail, Difficulty, Grooming, OpenState } from '../types.ts';
import { arr, obj, str } from './read.ts';

export const url = (slug: string) => `https://open-piste.raed.workers.dev/resorts/${slug}`;

const STATES: Record<string, OpenState> = {
  open: 'open', scheduled: 'scheduled', on_hold: 'on_hold', closed: 'closed', out_of_period: 'closed',
};
const GROOMING: Record<string, Grooming> = { groomed: 'groomed', partially_groomed: 'partial', not_groomed: 'none' };
const COLOURS = new Set(['green', 'blue', 'red', 'black']);

/** Downhill pistes only. Its avalanche level is not used: it can differ from the official bulletin. */
export function parse(body: unknown): { data: Detail; reportedAt: string | null } {
  const d = obj(body), lifts = arr(d.lifts).map(obj), pistes = arr(d.pistes).map(obj);
  if (!lifts.length && !pistes.length) throw new Error('no list of lifts and pistes');
  return {
    reportedAt: str(d.pistes_updated_at) ?? str(d.lifts_updated_at),
    data: {
      lifts: lifts.map((l) => ({ name: str(l.name) ?? '?', type: str(l.lift_type), state: STATES[str(l.status) ?? ''] ?? 'unknown' })),
      pistes: pistes.filter((p) => p.activity_type === 'downhill').map((p) => ({
        name: str(p.name) ?? '?',
        difficulty: COLOURS.has(str(p.difficulty) ?? '') ? (p.difficulty as Difficulty) : null,
        state: STATES[str(p.status) ?? ''] ?? 'unknown',
        grooming: GROOMING[str(p.grooming) ?? ''] ?? 'unknown',
      })),
    },
  };
}
