import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ridden } from '../scripts/lifts.ts';
import { fit } from '../src/fit.ts';
import { measure, resample, toLambert93 } from '../src/geo.ts';
import { coloured, matchLifts, matchPistes } from '../src/match.ts';
import { RESORTS } from '../src/resorts.ts';
import { places } from '../src/places.ts';
import { planRoute } from '../src/route.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { PisteStatus, Snapshot, TerrainLift, TerrainPiste } from '../src/types.ts';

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

test('an alias goes before the same name', () => {
  const t = [run('Ecureuil', { difficulty: 'black' }), run('Ecureuils')], r = { aliases: { ecureuils: ['Ecureuil'], 'chemin ecureuils': ['Ecureuils'] } };
  assert.deepEqual(matchPistes([status('LES ECUREUILS', { difficulty: 'black' }), status('CHEMIN DES ECUREUILS')], t, r).map((m) => m.terrain.map((x) => x.id)), [['Ecureuil'], ['Ecureuils']]);
});

test('where the report and the map differ, the colour of the report is shown; namesakes keep theirs', () => {
  const t = { resort: 'x', builtAt: '', sources: [], lifts: [], pistes: [run('Le Lac'), run('Croix', { id: 'a', difficulty: 'red' }), run('Croix', { id: 'b', difficulty: 'black' }), run('Other')] };
  const now = coloured([status('LE LAC', { difficulty: 'blue' }), status('LA CROIX', { difficulty: 'red' }), status('OTHER', { difficulty: null })], t, {});
  assert.deepEqual(now.pistes.map((p) => p.difficulty), ['blue', 'red', 'black', 'green']);
  assert.equal(coloured([status('LE LAC', { difficulty: 'blue' })], t, {}), coloured([status('LE LAC', { difficulty: 'blue' })], t, {}));
  assert.equal(coloured([status('LE LAC')], t, {}), t);
});

test('the corrected colours are in the map', async () => {
  for (const r of RESORTS) for (const [name, colour] of Object.entries(r.colours ?? {})) {
    const lines = (await loadTerrain(r.id)).pistes.filter((p) => p.name === name);
    assert.ok(lines.length && lines.every((p) => p.difficulty === colour), `${r.id}: ${name}`);
  }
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

const lift = (name: string, line: [number, number][], o: Partial<TerrainLift> = {}): TerrainLift =>
  ({ id: `${name} ${line[0]}`, name, type: 'funicular', bottomM: 0, topM: 100, lengthM: 1000, seconds: null, oneWay: false, line, ...o });

test('lifts: numbers on the mountain are not part of the name, the type tells two of one name apart', () => {
  const t = [lift('Mélézet R4', [[6, 44], [6, 45]], { type: 'chair_lift' }), lift('Mélézet 1 R12', [[6, 44], [6, 45]], { type: 'platter' }), lift('Mayt V5', [[6, 44], [6, 45]], { type: 'chair_lift' })];
  const found = (name: string) => matchLifts([{ name, type: 'chairlift', state: 'open' }], t, {})[0]!.terrain?.name;
  assert.equal(found('R4 Mélézet'), 'Mélézet R4');
  assert.equal(found('TSD MAYT'), 'Mayt V5');
  assert.equal(found('R4 Razis'), undefined);
});

test('a funicular in two pieces is one lift; plans and passing loops are none', () => {
  const all = ridden([lift('Funival', [[6.96, 45.455], [6.95, 45.443]], { bottomM: 1930, topM: 2691 }), lift('Funival', [[6.964, 45.459], [6.96, 45.455]], { bottomM: 1799, topM: 1930 }),
    lift('Perce-Neige', [[6.89, 45.45], [6.89, 45.42]], { lengthM: 3400 }), lift('Perce-Neige', [[6.902, 45.436], [6.902, 45.437]], { lengthM: 110 }), lift('(Project) Bozel', [[6.6, 45.4], [6.6, 45.5]], { type: 'gondola' })]);
  assert.deepEqual(all.map((l) => [l.name, l.bottomM, l.topM, l.line.length]), [['Funival', 1799, 2691, 3], ['Perce-Neige', 0, 100, 2]]);
});

test('resorts cut along a ridge share no line', async () => {
  for (const r of RESORTS.filter((x) => x.divide)) for (const o of RESORTS.filter((x) => x.divide && x.id > r.id && x.areas.join() === r.areas.join())) {
    const [a, b] = await Promise.all([loadTerrain(r.id), loadTerrain(o.id)]), ids = new Set([...a.pistes, ...a.lifts].map((x) => x.id));
    assert.deepEqual([...b.pistes, ...b.lifts].filter((x) => ids.has(x.id)).map((x) => x.name), []);
  }
});

test('ways down that are no pistes stay out of everything that judges or plans', async () => {
  for (const r of RESORTS) {
    const t = await loadTerrain(r.id), routes = t.routes ?? [];
    assert.equal(routes.length, r.offPiste?.ways.length ?? 0, r.id);
    for (const w of routes) {
      assert.ok(w.name && w.profile[0]! > w.profile.at(-1)!, w.name);
      assert.ok(!t.pistes.some((p) => p.id === w.id || p.name === w.name), `${w.name} is not listed as a piste`);
      assert.equal(planRoute(r, { detail: { ok: false } } as Snapshot, t, { discipline: 'ski', level: 'advanced' }, ['entrance:0', `run:${w.id}`]).ok, false, `${w.name}: no route leads over it`);
      assert.ok(!places(r, t).some((p) => [...p.arrive, ...p.leave].some((l) => l.id === w.id)));
    }
  }
});
