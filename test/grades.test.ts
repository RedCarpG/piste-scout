import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grades } from '../src/grades.ts';
import { RESORTS } from '../src/resorts.ts';
import type { Hour } from '../src/types.ts';

const status = { state: 'open' as const, snowSummitCm: 89, snowBaseCm: 66, snowBaseAt: null, lastSnowfall: null, liftsOpen: 12, liftsTotal: 17, pistesOpen: 41, pistesTotal: 45 };
const hour = (snowfallCm: number): Hour => ({ time: '', tempC: 0, snowfallCm, rainMm: 0, gustKmh: 0, windFromDeg: null, freezingLevelM: null, visibilityM: null });

test('grades: steps for each figure', () => {
  const g = grades(status, { level: 2, massif: null, validUntil: null, bands: [] }, [hour(6), hour(6)], 'busy');
  assert.deepEqual([g.lifts, g.pistes, g.snow, g.newSnow, g.avalanche, g.crowd].map((x) => x!.step), [2, 3, 2, 2, 2, 3]);
  assert.equal(g.avalanche!.of, 5);
});
test('grades: nothing is said about what is missing', () => {
  const g = grades({ ...status, state: 'no_report' }, null, [], 'quiet');
  assert.deepEqual([g.lifts, g.pistes, g.snow, g.newSnow, g.avalanche], [null, null, null, null, null]);
  assert.equal(grades({ ...status, snowSummitCm: null, snowBaseCm: null }, null, [], 'quiet').snow, null);
  assert.equal(grades({ ...status, liftsOpen: 0 }, null, [], 'quiet').lifts!.word, 'openNone');
});
test('cameras: every place is near its resort', () => {
  for (const r of RESORTS) for (const c of r.cameras) if (c.at) assert.ok(Math.abs(c.at[1] - r.lat) < 0.06 && Math.abs(c.at[0] - r.lon) < 0.17, `${r.id} ${c.name}`);
});
