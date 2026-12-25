import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error plain JavaScript of the page
import { numbers, stations, summits } from '../web/heights.js';

// A cone 2000 m high in the middle of a square 6 km wide, 100 m lower for every 200 m outwards.
const N = 301, side = 6000, step = side / (N - 1), high = (x: number, z: number) => 2000 - Math.hypot(x, z) / 2, h = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = high(i * step - side / 2, j * step - side / 2);
const relief = { h, step, side, ground: high }, area = [-2500, -2500, 2500, 2500];

test('numbers stand on their contour line, clear of pistes and apart from each other', () => {
  const piste = Array.from({ length: 200 }, (_, i) => [i * 14, 0, 0]), found: { x: number; z: number; metres: number; apart: number; along: [number, number] }[] = numbers(relief, N, area, [piste]);
  assert.ok(found.length > 20);
  for (const p of found) {
    assert.ok(p.metres % 100 === 0 && Math.abs(high(p.x, p.z) - p.metres) < 2);
    assert.ok(Math.abs(p.along[0] * p.x + p.along[1] * p.z) < 0.05 * Math.hypot(p.x, p.z), 'runs along the line');
    assert.ok(p.x < 0 || Math.abs(p.z) > 12);
  }
  for (const [i, p] of found.entries()) for (const q of found.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= p.apart);
});

test('a summit is found once, with its height', () => {
  const found = summits(relief, N, area, high);
  assert.deepEqual(found.map((p: { metres: number }) => p.metres), [2000]);
});

test('lifts that meet share one height', () => {
  const lift = (id: string, bottomM: number, topM: number, x: number) => ({ id, bottomM, topM, path: [[x, bottomM, 0], [0, topM, 0]] });
  const found = stations([lift('a', 1500, 1900, 900), lift('b', 1400, 1905, -900), { ...lift('c', 0, 0, 400), bottomM: null, topM: null }]);
  assert.deepEqual(found.map((s: { metres: number; ids: string[] }) => [s.metres, s.ids]), [[1905, ['b', 'a']], [1400, ['b']], [1500, ['a']]]);
});
