import type { CrowdLevel } from './crowd.ts';
import type { Avalanche, Hour, Summary } from './types.ts';

/** How much there is of something: `step` of `of`, a word for it, and whether that is good news. The page never shows the colour without the word. */
export interface Grade { step: number; of: number; word: string; tone: 'good' | 'fair' | 'poor' | 'bad' | 'none' }

/** Where the steps start. Provisional: share of lifts or pistes open; cm of snow at the top and at the base; cm of new snow in 24 hours. */
export const STEPS = { open: [0.4, 0.8], topCm: [50, 100], baseCm: [30, 60], newCm: [1, 10, 30] };

const past = (v: number, steps: number[]) => steps.filter((s) => v >= s).length;
function open(n: number | null | undefined, total: number | null | undefined): Grade | null {
  if (n === null || n === undefined || !total) return null;
  if (n === 0) return { step: 0, of: 3, word: 'openNone', tone: 'bad' };
  const i = past(n / total, STEPS.open);
  return { step: i + 1, of: 3, word: ['openFew', 'openSome', 'openMost'][i]!, tone: (['poor', 'fair', 'good'] as const)[i]! };
}
function depth(cm: number | null, steps: number[]): Grade | null {
  if (cm === null) return null;
  const i = past(cm, steps);
  return { step: cm > 0 ? i + 1 : 0, of: 3, word: ['snowThin', 'snowFair', 'snowDeep'][i]!, tone: (['poor', 'fair', 'good'] as const)[i]! };
}
/** Steps for the row of figures under the map; null where there is no figure. The avalanche level keeps the five steps of the official scale. */
export function grades(status: Summary | null, avalanche: Avalanche | null, next: Hour[], crowd: CrowdLevel) {
  const s = status?.state === 'no_report' ? null : status, cm = next.length ? Math.round(next.reduce((a, h) => a + (h.snowfallCm ?? 0), 0)) : null, level = avalanche?.level ?? 0, i = cm === null ? 0 : past(cm, STEPS.newCm);
  const people = (['quiet', 'medium', 'busy', 'peak'] as const).indexOf(crowd);
  return {
    lifts: open(s?.liftsOpen, s?.liftsTotal), pistes: open(s?.pistesOpen, s?.pistesTotal),
    snow: s ? (s.snowSummitCm !== null ? depth(s.snowSummitCm, STEPS.topCm) : depth(s.snowBaseCm, STEPS.baseCm)) : null,
    // A lot of new snow is neither good nor bad: better riding, more avalanches.
    newSnow: cm === null ? null : { step: i, of: 3, word: ['newNone', 'newLittle', 'newSome', 'newMuch'][i]!, tone: 'none' as const },
    avalanche: level >= 1 && level <= 5 ? { step: level, of: 5, word: `risk${level}`, tone: (['good', 'fair', 'poor', 'bad', 'bad'] as const)[level - 1]! } : null,
    crowd: { step: people + 1, of: 4, word: '', tone: (['good', 'fair', 'poor', 'bad'] as const)[people]! },
  } satisfies Record<string, Grade | null>;
}
