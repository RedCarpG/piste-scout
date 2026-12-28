import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gust, moment, nextDay, sky, windFrom } from '../src/sky.ts';
// @ts-expect-error: the page is plain JavaScript
import { blowing, crests, heading, lowSun, shine, villages } from '../web/air.js';
// @ts-expect-error: the page is plain JavaScript
import { amount, falls, shroud, strength } from '../web/weather.js';
import { parse } from '../src/sources/openmeteo.ts';
import type { Hour, Sourced } from '../src/types.ts';

const now = Date.parse('2026-12-23T19:20+01:00');
const weather = (snowfallCm: number | null, rainMm: number | null, freezingLevelM: number | null, stale = false): Sourced<Hour[]> => {
  const hour = (time: string, on: boolean): Hour => ({ time, tempC: 0, snowfallCm: on ? snowfallCm : 0, rainMm: on ? rainMm : 0, gustKmh: 40, windFromDeg: 200, freezingLevelM, visibilityM: null });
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
  const n = 200, h = Float32Array.from({ length: n * n }, (_, o) => 2000 - Math.abs((o % n) - 100) * 10), found = crests(h, n, 15, 500, heading(270), [-1000, -1000, 1000, 1000]);
  assert.ok(found.length > 20); assert.ok(found.every((p: [number, number, number, number]) => Math.abs(p[0] - 7.5) < 60 && Math.abs(p[2]) <= 1010));
});

test('light, moderate and heavy snow and rain look clearly different', () => {
  const at = (snowCm: number, rainMm = 0) => ({ snowCm, rainMm, lineM: null, gustKmh: null }), all = [at(0.2), at(1), at(3)];
  assert.deepEqual(all.map(falls), [0, 1, 2]); assert.deepEqual([at(0, 0.5), at(0, 4), at(0, 8)].map(falls), [0, 1, 2]);
  for (const f of [amount, strength]) { const [a, b, c] = all.map(f) as [number, number, number]; assert.ok(b - a > 0.2 && c - b > 0.2 && a > 0 && c <= 1); }
  assert.equal(shroud(at(0.2)), 0);
});

test('the wind blows away from where the forecast says it comes from', () => {
  assert.equal(windFrom(weather(0, 0, 2000), now), 200);
  const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]!) < 1e-9);
  // East and south.
  assert.ok(near(heading(270), [1, 0])); assert.ok(near(heading(0), [0, 1])); assert.ok(near(heading(null), heading(315)));
});

test('showers count as rain, and a missing value stays missing', () => {
  const read = (rain: (number | null)[], showers?: number[]) => parse({ hourly: { time: ['2026-12-23T19:00'], rain, showers } }).data[0]!;
  assert.equal(read([1], [2]).rainMm, 3); assert.equal(read([1]).rainMm, 1); assert.equal(read([null]).rainMm, null); assert.equal(read([1]).windFromDeg, null);
});

test('the light is warm only around sunrise and sunset', () => {
  // Nice, 24 December: the sun rises at 8:01 and sets at 16:58.
  const at = (time: string) => lowSun(7.2, 44.1, new Date(`2026-12-24T${time}+01:00`).getTime());
  assert.equal(at('12:30'), 0); assert.equal(at('21:00'), 0); assert.equal(at('04:00'), 0);
  assert.ok(at('16:50') > 0.9); assert.ok(at('08:10') > 0.9); assert.ok(at('15:55') > 0.1 && at('15:55') < 0.9);
});

test('a village shines where its houses stand', () => {
  const light = shine([[-100, 100, 1, 50]], 64, [-320, -320, 320, 320]), at = (x: number, z: number) => light[Math.floor((z + 320) / 10) * 64 + Math.floor((x + 320) / 10)]!;
  assert.ok(at(-100, 100) > 140); assert.equal(at(200, -200), 0);
  const all = villages([...Array.from({ length: 20 }, (_, i) => [i, i, 0.5]), [2000, 2000, 0.3]]);
  assert.equal(all.length, 1, 'a single hut has no glow above it');
});
test('forecast hours are those of the resort, wherever the reader is', () => {
  const zone = process.env.TZ;
  try {
    for (const tz of ['Europe/Paris', 'Asia/Shanghai', 'America/New_York']) {
      process.env.TZ = tz;
      assert.equal(moment('2026-12-28T09:00'), Date.parse('2026-12-28T08:00Z'), tz);
      assert.equal(moment('2027-04-10T09:00'), Date.parse('2027-04-10T07:00Z'), tz);
      assert.equal(sky(weather(0.7, 0, 1500), 1600, 2600, now)?.snowCm, 0.7, tz);
      const w = weather(1, 0, 1500);
      assert.deepEqual(w.ok && nextDay(w.data, now).map((h) => h.time), ['2026-12-23T20:00', '2026-12-23T21:00'], tz);
    }
    // The night the clocks go forward.
    assert.equal(moment('2027-03-28T01:00'), Date.parse('2027-03-28T00:00Z'));
    assert.equal(moment('2027-03-28T03:00'), Date.parse('2027-03-28T01:00Z'));
    assert.ok(Number.isNaN(moment('')));
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});
