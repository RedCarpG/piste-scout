import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gust, sky } from '../src/sky.ts';
// @ts-expect-error: the page is plain JavaScript
import { blowing, crests } from '../web/air.js';
import type { Hour, Sourced } from '../src/types.ts';

const now = new Date('2026-12-23T19:20').getTime();
const weather = (snowfallCm: number | null, rainMm: number | null, freezingLevelM: number | null, stale = false): Sourced<Hour[]> => {
  const hour = (time: string, on: boolean): Hour => ({ time, tempC: 0, snowfallCm: on ? snowfallCm : 0, rainMm: on ? rainMm : 0, gustKmh: 40, freezingLevelM, visibilityM: null });
  return { ok: true, source: 'test', url: '', readAt: '', reportedAt: null, stale, data: [hour('2026-12-23T19:00', false), hour('2026-12-23T20:00', true), hour('2026-12-23T21:00', false)] };
};

test('snow above the melting height and rain below it', () => {
  const s = sky(weather(0.7, 0, 2300), 1600, 2600, now)!;
  assert.equal(s.lineM, 2000);
  assert.ok(Math.abs(s.rainMm - 1) < 1e-9 && Math.abs(s.snowCm - 0.7) < 1e-9);
});
test('the whole resort gets snow when it is cold and rain when it is warm', () => {
  assert.deepEqual(sky(weather(0.7, 0, 1500), 1600, 2600, now), { snowCm: 0.7, rainMm: 0, lineM: null, gustKmh: 40 });
  assert.deepEqual(sky(weather(0, 2, 3200), 1600, 2600, now), { snowCm: 0, rainMm: 2, lineM: null, gustKmh: 40 });
});
test('without a freezing level only what the forecast says for the top', () => {
  assert.deepEqual(sky(weather(0.3, 0, null), 1600, 2600, now), { snowCm: 0.3, rainMm: 0, lineM: null, gustKmh: 40 });
});
test('nothing for a dry hour, an old forecast or a missing one', () => {
  assert.equal(sky(weather(0, 0, 2000), 1600, 2600, now), null);
  assert.equal(sky(weather(null, null, 2000), 1600, 2600, now), null);
  assert.equal(sky(weather(1, 0, 2000, true), 1600, 2600, now), null);
  assert.equal(sky({ ok: false, source: '', url: '', error: '' }, 1600, 2600, now), null);
});

test('snow blows off the ridges only in wind that is known', () => {
  assert.equal(gust(weather(0, 0, 2000), now), 40);
  assert.equal(gust(weather(0, 0, 2000, true), now), null);
  assert.equal(blowing(null), 0); assert.equal(blowing(20), 0); assert.equal(blowing(50), 0.5); assert.equal(blowing(120), 1);
  // A ridge that runs north to south, 15 m between the points: all of it is found, and nothing beside it or outside the box.
  const n = 200, h = Float32Array.from({ length: n * n }, (_, o) => 2000 - Math.abs((o % n) - 100) * 10), found = crests(h, n, 15, 500, [-1000, -1000, 1000, 1000]);
  assert.ok(found.length > 20); assert.ok(found.every((p: [number, number, number, number]) => Math.abs(p[0] - 7.5) < 60 && Math.abs(p[2]) <= 1010));
});
