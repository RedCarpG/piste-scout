import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import type { Crowd } from '../src/crowd.ts';
import { notices, noticeText } from '../src/notices.ts';
import { RESORTS } from '../src/resorts.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { Hour, Snapshot } from '../src/types.ts';

const now = Date.parse('2027-01-12T08:00Z'), ok = (data: unknown, stale = false) => ({ ok: true, stale, data }), off = { ok: false };
const snap = (o: object) => ({ summary: ok({ state: 'open' }), detail: off, avalanche: ok({ level: 2, bands: [] }), weather: off, ...o }) as unknown as Snapshot;
const days = (...levels: string[]) => levels.map((level, i) => ({ date: `2027-01-${12 + i}`, level })) as Crowd[];
const hour = (time: string, x: Partial<Hour>) => ({ time, ...x }) as Hour;

test('notices: an ordinary day says nothing', () => assert.deepEqual(notices(snap({}), days('busy'), now), []));
test('notices: only the next 24 hours of a fresh forecast count', () => {
  const hours = [hour('2027-01-12T07:00Z', { gustKmh: 120 }), hour('2027-01-12T12:00Z', { gustKmh: 64.6, snowfallCm: 6 }), hour('2027-01-13T07:00Z', { snowfallCm: 5 }), hour('2027-01-13T09:00Z', { gustKmh: 130 })];
  assert.deepEqual(notices(snap({ weather: ok(hours) }), [], now), [{ code: 'gust', kmh: 65 }, { code: 'snow', cm: 11 }]);
  assert.deepEqual(notices(snap({ weather: ok(hours, true) }), [], now), []);
});
test('notices: avalanche first, then a missing report, the first peak day and old data', () => {
  const n = notices(snap({ avalanche: ok({ level: 3, bands: [] }), summary: ok({ state: 'no_report' }, true) }), days('busy', 'peak', 'peak'), now);
  assert.deepEqual(n.map((x) => x.code), ['avalanche', 'noReport', 'peak', 'stale']);
  assert.deepEqual(noticeText(n[2]!, 'en'), ['Crowds', 'Peak expected from 13 Jan']);
});
test('relief: every resort has one that fits its pistes', async () => {
  const N = 1000, R = 6378137, rad = Math.PI / 180;
  for (const r of RESORTS) {
    const b = new Uint8Array(gunzipSync(await readFile(new URL(`../data/terrain/${r.id}.relief.gz`, import.meta.url)))), q = new Int32Array(N * N);
    assert.equal(b.length, 32 + 2 * N * N);
    const [cx, cy, k, side] = new Float64Array(b.buffer, b.byteOffset, 4) as unknown as [number, number, number, number];
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
      const v = b[32 + o]! | (b[32 + N * N + o]! << 8);
      q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1]! : 0) + (j ? q[o - N]! : 0) - (i && j ? q[o - N - 1]! : 0);
    }
    const t = await loadTerrain(r.id), errors = [...t.pistes, ...(t.routes ?? [])].flatMap((p) => ([[p.line[0]!, p.profile[0]!], [p.line.at(-1)!, p.profile.at(-1)!]] as const).map(([[lon, lat], z]) => {
      const x = (R * lon * rad - cx) * k, y = -(R * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2)) - cy) * k, at = (v: number) => Math.round(((v + side / 2) / side) * (N - 1));
      return Math.abs(q[at(y) * N + at(x)]! / 4 - z);
    })).sort((a, b) => a - b);
    assert.ok(errors[errors.length >> 1]! < 4 && errors.at(-1)! < 30, `${r.id}: ${errors[errors.length >> 1]} m typical, ${errors.at(-1)} m at worst`);
  }
});
