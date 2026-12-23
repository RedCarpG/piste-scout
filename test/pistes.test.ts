import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit } from '../src/fit.ts';
import { measure, resample, toLambert93 } from '../src/geo.ts';
import { matchPistes } from '../src/match.ts';
import { RESORTS } from '../src/resorts.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { PisteStatus, TerrainPiste } from '../src/types.ts';

const status = (name: string, o: Partial<PisteStatus> = {}): PisteStatus => ({ name, difficulty: 'green', state: 'open', grooming: 'groomed', ...o });
const run = (name: string, o: Partial<TerrainPiste> = {}): TerrainPiste =>
  ({ id: name, name, difficulty: 'green', lengthM: 500, dropM: 60, avgPct: 12, maxPct: 20, flatM: 0, aspect: 'N', flatAt: null, steepAt: [0, 50], profile: [], line: [], ...o });

test('Lambert-93 agrees with PROJ', () => {
  const [x, y] = toLambert93(7.1454, 44.1869);
  assert.ok(Math.abs(x - 1031244.3775) < 0.01 && Math.abs(y - 6351795.8323) < 0.01);
});

test('finds the flat in the middle of a slope, from either end', () => {
  const xy = resample([[0, 0], [600, 0]]); // 200 m at 20 %, 200 m level, 200 m at 40 %
  const z = xy.map(([x]) => (x < 200 ? 2000 - x * 0.2 : x < 400 ? 1960 : 1960 - (x - 400) * 0.4));
  const m = measure(xy, z)!;
  // Smoothing over 30 m blurs both ends, so a flat reads up to 30 m short, never long.
  assert.ok(m.flatM <= 200 && m.flatM >= 170, `flat ${m.flatM}`);
  assert.equal(m.maxPct, 40);
  assert.equal(m.aspect, 'E');
  assert.ok(m.flatAt![0] >= 200 && m.flatAt![1] <= 400 && m.steepAt[0] >= 390);
  assert.deepEqual(measure(xy.toReversed(), z.toReversed()), { ...m, reversed: true });
});

test('no figures without terrain', () => {
  const xy = resample([[0, 0], [600, 0]]);
  assert.equal(measure(xy, xy.map((_, i) => (i === 7 ? NaN : 2000 - i))), null);
});

test('matching: accents and lift words ignored, colour splits shared names, near misses stay out', () => {
  const t = [run('Vallon', { id: 'a', difficulty: 'blue' }), run('Vallon', { id: 'b', difficulty: 'black' }), run('Gypaète')];
  const ids = (s: PisteStatus) => matchPistes([s], t, {})[0]!.terrain.map((x) => x.id);
  assert.deepEqual(ids(status('VALLON', { difficulty: 'black' })), ['b']);
  assert.deepEqual(ids(status('PISTE DU GYPAETE')), ['Gypaète']);
  assert.deepEqual(ids(status('Vallons')), []);
});

test('runs without a grade on the map are not used', () => {
  assert.deepEqual(matchPistes([status('LEVANT')], [run('Levant', { difficulty: null, maxPct: 46 })], {})[0]!.terrain, []);
});

test('every alias points at a run that exists', async () => {
  for (const r of RESORTS) {
    const { pistes } = await loadTerrain(r.id);
    for (const [key, names] of Object.entries(r.aliases ?? {})) for (const n of names)
      assert.ok(matchPistes([status(n)], pistes, {})[0]!.terrain.length, `${r.id}: ${key} -> ${n}`);
  }
});

test('the same long flat rules out a snowboard but not skis', () => {
  const t = [run('Access', { flatM: 485 })];
  assert.equal(fit({ discipline: 'snowboard', level: 'advanced' }, status('Access'), t).verdict, 'avoid');
  const ski = fit({ discipline: 'ski', level: 'beginner' }, status('Access'), t);
  assert.equal(ski.verdict, 'good');
  assert.ok(ski.reasons.some((r) => r.code === 'poling'));
});

test('a green colour does not hide a steep part from a beginner', () => {
  const f = fit({ discipline: 'ski', level: 'beginner' }, status('Boulevard'), [run('Boulevarde', { maxPct: 31 })]);
  assert.deepEqual(f, { verdict: 'avoid', reasons: [{ code: 'steepest', pct: 31 }] });
});

test('no advice without terrain', () => {
  assert.equal(fit({ discipline: 'ski', level: 'beginner' }, status('X'), []).verdict, 'unknown');
});
