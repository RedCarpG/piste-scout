import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partsOf } from '../src/report.ts';
import { RESORTS } from '../src/resorts.ts';
import { entranceLifts, planRoute } from '../src/route.ts';
import type { Rider } from '../src/fit.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { Detail, OpenState, Resort, Snapshot, TerrainFile, TerrainLift, TerrainPiste } from '../src/types.ts';

// A small hill: x runs east in metres, from the village at 0 (1000 m) to the top at 1000 (1300 m).
const at = (x: number, y = 0): [number, number] => [7 + x / (111_320 * Math.cos((44 * Math.PI) / 180)), 44 + y / 110_574];
const run = (id: string, y: number, from: number, to: number, more: Partial<TerrainPiste> = {}): TerrainPiste => ({
  id, name: id, difficulty: 'blue', lengthM: Math.abs(from - to), dropM: 0, avgPct: 30, maxPct: 30, flatM: 0, aspect: 'W', flatAt: null, steepAt: [0, 50],
  profile: Array.from({ length: 49 }, (_, i) => 1000 + (from + ((to - from) * i) / 48) * 0.3), line: [at(from), at((from + to) / 2, y), at(to)], ...more,
});
const lift = (id: string, from: number, to: number, type = 'chair_lift'): TerrainLift => ({ id, name: id, type, bottomM: 1000 + from * 0.3, topM: 1000 + to * 0.3, lengthM: to - from, seconds: null, oneWay: false, line: [at(from), at(to)] });
const resort = { ...RESORTS[0]!, lat: 44, aliases: {}, liftAliases: {}, entrances: [{ name: 'Village', lifts: ['Up'] }] } as Resort;
const hill = (pistes: TerrainPiste[], lifts = [lift('Up', 0, 1000)]): TerrainFile => ({ resort: 'hill', builtAt: '', sources: [], pistes, lifts });
const report = (states: Record<string, OpenState> | null, lifts: Record<string, OpenState> = { Up: 'open' }) => ({ detail: states === null ? { ok: false } : { ok: true, data: {
  pistes: Object.entries(states).map(([name, state]) => ({ name, state, difficulty: 'blue', grooming: 'groomed' })), lifts: Object.entries(lifts).map(([name, state]) => ({ name, state, type: 'chair' })),
} satisfies Detail } }) as unknown as Snapshot;
const boarder: Rider = { discipline: 'snowboard', level: 'advanced' }, skier: Rider = { discipline: 'ski', level: 'advanced' };
const names = (s: Snapshot, t: TerrainFile, rider = boarder, stops = ['lift:Up', 'entrance:0']) => { const x = planRoute(resort, s, t, rider, stops); assert.ok(x.ok); return x.steps.map((q) => q.name); };

test('goes up by lift and down by piste', () => {
  const x = planRoute(resort, report({ Down: 'open' }), hill([run('Down', 200, 1000, 0)]), boarder, ['entrance:0', 'run:Down']);
  assert.ok(x.ok);
  assert.deepEqual(x.steps.map((s) => [s.kind, s.fromM, s.toM, s.unknown]), [['lift', 1000, 1300, false], ['run', 1300, 1000, false]]);
  assert.deepEqual([x.downM, x.lengthM], [300, 1000]);
});
test('a chairlift takes nobody down, a gondola does', () => {
  assert.equal(planRoute(resort, report({}), hill([]), boarder, ['lift:Up', 'entrance:0']).ok, false);
  const x = planRoute(resort, report(null), hill([], [lift('Up', 0, 1000, 'gondola'), lift('Other', 500, 1000)]), boarder, ['lift:Other', 'entrance:0']);
  assert.ok(x.ok);
  assert.deepEqual(x.steps.map((s) => [s.name, s.kind === 'lift' && s.down, s.toM]), [['Up', true, 1000]]);
});
test('uses only what is open, and says what is missing', () => {
  const t = hill([run('Short', 200, 1000, 0), run('Long', 400, 1000, 0, { lengthM: 1600 })]);
  assert.deepEqual(names(report({ Short: 'open', Long: 'open' }), t), ['Short']);
  assert.deepEqual(names(report({ Short: 'closed', Long: 'open' }), t), ['Long']);
  assert.deepEqual(planRoute(resort, report({ Short: 'closed', Long: 'closed' }), t, boarder, ['lift:Up', 'entrance:0']), { ok: false, leg: 0, closed: ['Short'] });
  assert.deepEqual(planRoute(resort, report({ Short: 'open' }, { Up: 'closed' }), t, boarder, ['entrance:0', 'run:Short']), { ok: false, leg: 0, closed: ['Up'] });
});
test('a snowboard goes round a long flat, skis need not', () => {
  const t = hill([run('Flat', 200, 1000, 0, { flatM: 300, flatAt: [300, 600] }), run('Long', 400, 1000, 0, { lengthM: 1600 })]), s = report({ Flat: 'open', Long: 'open' });
  assert.deepEqual([names(s, t), names(s, t, skier)], [['Long'], ['Flat']]);
  const only = planRoute(resort, s, hill([t.pistes[0]!]), boarder, ['lift:Up', 'entrance:0']);
  assert.ok(only.ok && only.steps[0]!.kind === 'run' && only.steps[0]!.flatM === 300);
});
test('a beginner goes round a steep part', () => {
  const t = hill([run('Steep', 200, 1000, 0, { maxPct: 50, steepAt: [400, 450] }), run('Gentle', 400, 1000, 0, { lengthM: 1600, maxPct: 20 })]);
  assert.deepEqual(names(report({ Steep: 'open', Gentle: 'open' }), t, { discipline: 'ski', level: 'beginner' }), ['Gentle']);
});
test('marks pistes the report leaves out, but not when there is no report', () => {
  const t = hill([run('Down', 200, 1000, 0)]), unknown = (s: Snapshot) => { const x = planRoute(resort, s, t, boarder, ['lift:Up', 'entrance:0']); assert.ok(x.ok); return x.steps[0]!.unknown; };
  assert.deepEqual([unknown(report({})), unknown(report(null))], [true, false]);
});
test('stops that do not exist have no way', () => {
  const t = hill([run('Down', 200, 1000, 0)]);
  for (const stops of [['entrance:9', 'run:Down'], ['entrance:0', 'run:nope'], ['entrance:0', 'x'], ['lift:', 'entrance:0']]) assert.equal(planRoute(resort, report(null), t, boarder, stops).ok, false);
});
for (const r of RESORTS) test(`${r.id}: every entrance has its lifts, and with everything open each leads to the others`, async () => {
  const t = await loadTerrain(r.id);
  r.entrances.forEach((e, i) => assert.equal(new Set(entranceLifts(r, t, i).map((l) => l.name)).size, e.lifts.length, e.name));
  for (const i of r.entrances.keys()) for (const j of r.entrances.keys()) if (i !== j) {
    const x = planRoute(r, report(null), t, boarder, [`entrance:${i}`, `entrance:${j}`]);
    // Without pistes nothing joins two lifts that start in the valley: the off-piste ways never do.
    if (!t.pistes.length) { assert.ok(!x.ok); continue; }
    assert.ok(x.ok, `${r.entrances[i]!.name} to ${r.entrances[j]!.name}`);
    for (const [k, s] of x.steps.entries()) if (k) assert.ok(s.fromM <= x.steps[k - 1]!.toM + 13, `${s.name} starts above the end of the step before`);
  }
});
test('a snowboard takes a chair rather than a drag lift, skis need not', () => {
  const t = hill([run('Down', 200, 1000, 0)], [lift('Up', 0, 1000, 'platter'), lift('Chair', 0, 1000)]), r = { ...resort, entrances: [{ name: 'Village', kind: 'village', lifts: ['Up', 'Chair'] }] } as Resort;
  t.lifts[1]!.seconds = 600;
  const first = (rider: Rider, terrain = t) => { const x = planRoute(r, report(null), terrain, rider, ['entrance:0', 'run:Down']); assert.ok(x.ok); return x.steps[0]!.name; };
  assert.deepEqual([first(boarder), first(skier), first(boarder, { ...t, lifts: [t.lifts[0]!] })], ['Chair', 'Up', 'Up']);
});
test('the parts of a long resort hold the lifts of their own entrance', async () => {
  const r = RESORTS.find((x) => x.id === 'serre-chevalier')!, t = await loadTerrain(r.id), parts = partsOf(r, t)!;
  assert.equal(partsOf(RESORTS[0]!, t), null);
  assert.equal(Object.keys(parts).length, t.pistes.length + t.lifts.length);
  r.entrances.forEach((_, i) => { for (const l of entranceLifts(r, t, i)) assert.equal(parts[l.id], i, l.name); });
});
