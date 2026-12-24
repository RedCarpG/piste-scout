import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { RESORTS } from '../src/resorts.ts';

const open = async (name: string) => new Uint8Array(gunzipSync(await readFile(new URL(`../data/terrain/${name}.gz`, import.meta.url))));
for (const r of RESORTS) test(`${r.id}: buildings, roads and pistes fit the finer ground`, async () => {
  const [ground, scene] = await Promise.all([open(`${r.id}.detail`), open(`${r.id}.scene`)]), [x, z, cell, w, h] = new Float64Array(ground.buffer, ground.byteOffset, 5) as unknown as [number, number, number, number, number];
  const long = new DataView(scene.buffer, scene.byteOffset).getUint32(0, true), { houses, roads } = JSON.parse(new TextDecoder().decode(scene.subarray(4, 4 + long))) as { houses: number[][]; roads: number[][] };
  assert.equal(scene.length, 4 + long + 4 * w * h);
  assert.ok(houses.length > 100 && roads.length > 20);
  for (const o of [...houses, ...roads]) {
    assert.ok(o[1]! > 0 && o[1]! <= 60);
    for (let i = 2; i < o.length; i += 2) assert.ok(o[i]! >= x - 5 && o[i]! <= x + w * cell + 5 && o[i + 1]! >= z - 5 && o[i + 1]! <= z + h * cell + 5);
  }
  for (const a of houses) assert.ok(a.length >= 8 && (a[0] === 0 || a.length === 10));
});
