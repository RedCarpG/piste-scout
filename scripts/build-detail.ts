// Builds data/terrain/<resort>.detail.gz: the ground around the pistes and lifts as a fine grid, with the height of the trees on it.
// Usage: npm run detail [-- resort ...], after npm run relief. Downloads 15 to 30 MB per resort. Needs no installed packages.
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { RESORTS } from '../src/resorts.ts';
import { loadTerrain } from '../src/terrain.ts';
import { CANOPY, grid, sound } from './ign.ts';

/** Metres around the outermost piste or lift, points at most, the finest spacing, points per download, metres per unit in the file. */
const MARGIN = 350, POINTS = 2_000_000, FINEST = 4, TILE = 750, UNIT = 0.05, N = 1000, R = 6378137, rad = Math.PI / 180;

/** Nothing grows higher in these mountains: what the canopy model finds up there are the ice towers of a glacier and overhanging rock. */
const TREELINE = 2450;

/** The coarse mountain, for places that the French model leaves out. Written by build-relief.ts. */
async function relief(id: string) {
  const b = new Uint8Array(gunzipSync(await readFile(`data/terrain/${id}.relief.gz`)));
  const [cx, cy, k, side] = new Float64Array(b.buffer, b.byteOffset, 4) as unknown as [number, number, number, number], q = new Int32Array(N * N);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const v = b[32 + o]! | (b[32 + N * N + o]! << 8);
    q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1]! : 0) + (j ? q[o - N]! : 0) - (i && j ? q[o - N - 1]! : 0);
  }
  const step = side / (N - 1);
  const at = (x: number, z: number) => {
    const u = (x + side / 2) / step, v = (z + side / 2) / step, i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, p = j * N + i;
    return ((q[p]! * (1 - a) + q[p + 1]! * a) * (1 - c) + (q[p + N]! * (1 - a) + q[p + N + 1]! * a) * c) / 4;
  };
  return { cx, cy, k, side, at };
}

const wanted = process.argv.slice(2);
for (const r of RESORTS.filter((x) => !wanted.length || wanted.includes(x.id))) {
  const { cx, cy, k, side, at } = await relief(r.id), t = await loadTerrain(r.id);
  const points = [...t.pistes, ...t.lifts, ...(t.routes ?? [])].flatMap((l) => l.line).map(([lon, lat]) => [(R * lon * rad - cx) * k, -(R * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2)) - cy) * k] as const);
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), limit = side / 2 - 50;
  const x0 = Math.max(-limit, Math.min(...xs) - MARGIN), x1 = Math.min(limit, Math.max(...xs) + MARGIN), z0 = Math.max(-limit, Math.min(...zs) - MARGIN), z1 = Math.min(limit, Math.max(...zs) + MARGIN);
  const cell = Math.max(FINEST, Math.sqrt(((x1 - x0) * (z1 - z0)) / POINTS)), w = Math.floor((x1 - x0) / cell) + 1, h = Math.floor((z1 - z0) / cell) + 1;
  const ground = new Float32Array(w * h), trees = new Uint8Array(w * h);
  let french = 0, wooded = 0;
  for (let j = 0; j < h; j += TILE) for (let i = 0; i < w; i += TILE) {
    // Tiles start half a cell outside their first point: the service gives the middle of each cell.
    const tw = Math.min(TILE, w - i), th = Math.min(TILE, h - j), west = cx + (x0 + (i - 0.5) * cell) / k, north = cy - (z0 + (j - 0.5) * cell) / k;
    const box = [west, north - (th * cell) / k, west + (tw * cell) / k, north];
    const [land, canopy] = await Promise.all([grid('EPSG:3857', box, tw, th), grid('EPSG:3857', box, tw, th, CANOPY)]);
    for (let b = 0; b < th; b++) for (let a = 0; a < tw; a++) {
      const o = (j + b) * w + i + a, v = land[b * tw + a]!, coarse = at(x0 + (i + a) * cell, z0 + (j + b) * cell), ok = sound(land, tw, th, a, b, coarse, 80, 300), c = canopy[b * tw + a]!;
      ground[o] = ok ? v : coarse;
      if (ok) french++;
      if (c >= 2 && c < 60 && ground[o]! < TREELINE) { trees[o] = Math.round(c); wooded++; }
    }
  }
  let base = Infinity, high = -Infinity;
  for (const v of ground) { if (v < base) base = v; if (v > high) high = v; }
  const n = w * h, q = new Int32Array(n), out = new Uint8Array(48 + 3 * n);
  new Float64Array(out.buffer, 0, 6).set([x0, z0, cell, w, h, base]);
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
    q[o] = Math.round((ground[o]! - base) / UNIT);
    const d = q[o]! - (i ? q[o - 1]! : 0) - (j ? q[o - w]! : 0) + (i && j ? q[o - w - 1]! : 0), e = (d << 1) ^ (d >> 31);
    if (e > 65535) throw new Error(`${r.id}: height step too large`);
    out[48 + o] = e & 255; out[48 + n + o] = e >> 8;
  }
  // Trees as they are: runs of nothing pack well.
  out.set(trees, 48 + 2 * n);
  const file = gzipSync(out, { level: 9 });
  await writeFile(`data/terrain/${r.id}.detail.gz`, file);
  console.log(`${r.id}: ${w} x ${h} points, ${cell.toFixed(1)} m apart, ${Math.round(base)} to ${Math.round(high)} m, ${Math.round((french / n) * 100)}% French model, ${Math.round((wooded / n) * 100)}% trees or buildings, ${Math.round(file.length / 1024)} KB`);
}
