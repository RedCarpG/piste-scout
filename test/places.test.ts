import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOfLifts, places } from '../src/places.ts';
import type { Link } from '../src/places.ts';
import { RESORTS } from '../src/resorts.ts';
import { entranceLifts } from '../src/route.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { TerrainFile, TerrainLift, TerrainPiste } from '../src/types.ts';

// The same small hill as in route.test.ts: x runs east in metres, 0.3 m up for each.
const at = (x: number, y = 0): [number, number] => [7 + x / (111_320 * Math.cos((44 * Math.PI) / 180)), 44 + y / 110_574];
const run = (id: string, from: number, to: number, more: Partial<TerrainPiste> = {}): TerrainPiste => ({
  id, name: id, difficulty: 'blue', lengthM: from - to, dropM: 0, avgPct: 30, maxPct: 30, flatM: 0, aspect: 'W', flatAt: null, steepAt: [0, 50],
  profile: Array.from({ length: 49 }, (_, i) => 1000 + (from + ((to - from) * i) / 48) * 0.3), line: [at(from), at((from + to) / 2), at(to)], ...more,
});
const lift = (id: string, from: number, to: number, type = 'chair_lift'): TerrainLift => ({ id, name: id, type, bottomM: 1000 + from * 0.3, topM: 1000 + to * 0.3, lengthM: to - from, seconds: null, oneWay: false, line: [at(from), at(to)] });
const hill = (pistes: TerrainPiste[], lifts: TerrainLift[]): TerrainFile => ({ resort: 'hill', builtAt: '', sources: [], pistes, lifts });
const at_ = (t: TerrainFile, id: string) => { const p = places({ lat: 44 }, t).find((x) => x.id === id); assert.ok(p); return p; };
const names = (links: Link[]) => links.map((l) => l.id + (l.kind === 'lift' && l.down ? ' down' : ''));

test('a lift leads away from its bottom and to its top; a gondola also takes people down', () => {
  const t = hill([run('Down', 1000, 0)], [lift('Chair', 0, 1000), lift('Cabin', 10, 990, 'gondola')]);
  assert.deepEqual([names(at_(t, 'Chair:0').arrive), names(at_(t, 'Chair:0').leave)], [['Cabin down', 'Down'], ['Chair', 'Cabin']]);
  assert.deepEqual([names(at_(t, 'Chair:1').arrive), names(at_(t, 'Chair:1').leave)], [['Chair', 'Cabin'], ['Cabin down', 'Down']]);
});
test('a piste that passes leads there with its upper part and away with the rest', () => {
  const p = at_(hill([run('Long', 1000, 0)], [lift('Half', 500, 1500)]), 'Half:0');
  assert.deepEqual([names(p.arrive), names(p.leave)], [['Long'], ['Half', 'Long']]);
  assert.deepEqual([p.arrive[0]!.parts, p.leave[1]!.parts].flat().map((x) => [Math.round(x.from), Math.round(x.to)]), [[0, 500], [500, 1000]]);
  assert.deepEqual([p.arrive[0]!.toM, p.leave[1]!.toM], [1150, 1000]);
});
test('a piste in several lines is followed to its end, once', () => {
  const p = at_(hill([run('a', 2000, 1000, { name: 'Same' }), run('b', 1000, 0, { name: 'Same' })], [lift('Up', 1000, 2000)]), 'Up:1');
  assert.deepEqual(p.leave.map((l) => [l.name, l.fromM, l.toM, l.parts.map((x) => x.id)]), [['Same', 1600, 1000, ['a', 'b']]]);
});
test('what lies at another height or too far away is not here', () => {
  const t = hill([run('Above', 1000, 0, { profile: Array.from({ length: 49 }, (_, i) => 1400 - i) }), run('Far', 1000, 200)], [lift('Up', 0, 1000)]);
  assert.deepEqual(names(at_(t, 'Up:0').arrive), []);
});
for (const r of RESORTS) test(`${r.id}: every line starts and ends somewhere, and every entrance has a way out`, async () => {
  const t = await loadTerrain(r.id), all = places(r, t), known = new Map([...t.pistes, ...t.lifts].map((l) => [l.id, l.lengthM]));
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  for (const l of t.lifts) { assert.ok(all.some((p) => p.leave.some((x) => x.id === l.id && !x.down))); assert.ok(all.some((p) => p.arrive.some((x) => x.id === l.id && !x.down))); }
  for (const p of all) for (const l of [...p.arrive, ...p.leave]) for (const x of l.parts) assert.ok(Math.min(x.from, x.to) >= 0 && Math.max(x.from, x.to) <= known.get(x.id)! + 1);
  r.entrances.forEach((_, i) => { const lifts = entranceLifts(r, t, i), e = placeOfLifts(all, lifts); for (const l of lifts) assert.ok(e.leave.some((x) => x.id === l.id)); });
});
