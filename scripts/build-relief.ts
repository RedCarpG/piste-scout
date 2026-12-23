// Builds data/terrain/<resort>.relief.gz: the mountain around a resort as a grid of heights, for the 3D view.
// Usage: npm run relief [-- resort ...], after npm run terrain. Downloads about 45 MB per map square into .cache/.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { RESORTS } from '../src/resorts.ts';
import { loadTerrain } from '../src/terrain.ts';
import { grid } from './ign.ts';

/** Points per side in the file, and in the finer grid it is made from. */
const N = 1000, FINE = 1500, TILE = 750, R = 6378137, rad = Math.PI / 180;

/** Copernicus 30 m heights cover what the French model leaves out, such as the Italian side of a ridge. */
async function square(lat: number, lon: number): Promise<Float32Array> {
  const name = `Copernicus_DSM_COG_10_N${String(lat).padStart(2, '0')}_00_E${String(lon).padStart(3, '0')}_00_DEM`, file = `.cache/${name}.tif`;
  if (!existsSync(file)) {
    await mkdir('.cache', { recursive: true });
    const res = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  const { data, info } = await sharp(file).extractChannel(0).raw({ depth: 'float' }).toBuffer({ resolveWithObject: true });
  if (info.width !== 3600 || info.height !== 3600) throw new Error(`${name}: unexpected size ${info.width} x ${info.height}`);
  const all = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
  return info.channels === 1 ? all : all.filter((_, i) => i % info.channels === 0);
}
const squares = new Map<string, Promise<Float32Array>>();
async function world(lons: number[], lats: number[]) {
  const need = new Map<string, Float32Array>();
  for (const lat of new Set([Math.min(...lats), Math.max(...lats)].map(Math.floor))) for (const lon of new Set([Math.min(...lons), Math.max(...lons)].map(Math.floor))) {
    const key = `${lat},${lon}`;
    if (!squares.has(key)) squares.set(key, square(lat, lon));
    need.set(key, await squares.get(key)!);
  }
  const at = (lon: number, lat: number) => {
    const z = need.get(`${Math.floor(lat)},${Math.floor(lon)}`)!;
    const x = Math.min(3598.999, (lon - Math.floor(lon)) * 3600), y = Math.min(3598.999, (Math.floor(lat) + 1 - lat) * 3600), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * 3600 + i;
    return (z[k]! * (1 - u) + z[k + 1]! * u) * (1 - v) + (z[k + 3600]! * (1 - u) + z[k + 3601]! * u) * v;
  };
  return (i: number, j: number) => at(lons[i]!, lats[j]!);
}

function smooth(z: Float32Array): Float32Array {
  const w = [0.05, 0.9, 0.05].map((_, i) => Math.exp(-((i - 1) ** 2) / (2 * 0.7 ** 2))), sum = w.reduce((a, b) => a + b, 0);
  const pass = (src: Float32Array, step: number, pos: (k: number) => number) => src.map((_, k) => {
    const p = pos(k);
    return (src[p > 0 ? k - step : k]! * w[0]! + src[k]! * w[1]! + src[p < FINE - 1 ? k + step : k]! * w[2]!) / sum;
  });
  return pass(pass(z, 1, (k) => k % FINE), FINE, (k) => Math.floor(k / FINE));
}

const wanted = process.argv.slice(2);
for (const r of RESORTS.filter((x) => !wanted.length || wanted.includes(x.id))) {
  const t = await loadTerrain(r.id), pts = [...t.pistes, ...t.lifts].flatMap((x) => x.line);
  const xs = pts.map((p) => R * p[0] * rad), ys = pts.map((p) => R * Math.log(Math.tan(Math.PI / 4 + (p[1] * rad) / 2)));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const k = Math.cos(2 * Math.atan(Math.exp(cy / R)) - Math.PI / 2); // ground metres per map metre
  const side = Math.max(15_000, 1.75 * Math.max(x1 - x0, y1 - y0) * k), cell = side / k / (FINE - 1), west = cx - side / k / 2, north = cy + side / k / 2;
  const lons = Array.from({ length: FINE }, (_, i) => (west + i * cell) / R / rad), lats = Array.from({ length: FINE }, (_, j) => (2 * Math.atan(Math.exp((north - j * cell) / R)) - Math.PI / 2) / rad);
  const wide = await world(lons, lats), z = new Float32Array(FINE * FINE);
  let french = 0;
  await Promise.all([0, TILE].flatMap((i) => [0, TILE].map(async (j) => {
    const l = west - cell / 2 + i * cell, n = north + cell / 2 - j * cell;
    const g = await grid('EPSG:3857', [l, n - TILE * cell, l + TILE * cell, n], TILE, TILE);
    for (let b = 0; b < TILE; b++) for (let a = 0; a < TILE; a++) {
      const other = wide(i + a, j + b), v = g[b * TILE + a]!, ok = v > 0 && Math.abs(v - other) < 120;
      if (ok) french++;
      z[(j + b) * FINE + i + a] = ok ? v : other;
    }
  })));
  const s = smooth(z), q = new Int32Array(N * N), out = new Uint8Array(32 + 2 * N * N);
  new Float64Array(out.buffer, 0, 4).set([cx, cy, k, side]);
  let low = Infinity, high = -Infinity;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const x = Math.min(FINE - 1.001, (i * (FINE - 1)) / (N - 1)), y = Math.min(FINE - 1.001, (j * (FINE - 1)) / (N - 1)), a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, p = b * FINE + a;
    const h = (s[p]! * (1 - u) + s[p + 1]! * u) * (1 - v) + (s[p + FINE]! * (1 - u) + s[p + FINE + 1]! * u) * v;
    low = Math.min(low, h); high = Math.max(high, h);
    // Quarter metres, stored as the difference from what the neighbours suggest: small numbers pack well.
    q[o] = Math.round(h * 4);
    const d = q[o]! - (i ? q[o - 1]! : 0) - (j ? q[o - N]! : 0) + (i && j ? q[o - N - 1]! : 0), e = (d << 1) ^ (d >> 31);
    if (e > 65535) throw new Error(`${r.id}: height step too large`);
    out[32 + o] = e & 255; out[32 + N * N + o] = e >> 8;
  }
  const file = gzipSync(out, { level: 9 });
  await writeFile(`data/terrain/${r.id}.relief.gz`, file);
  console.log(`${r.id}: ${(side / 1000).toFixed(1)} km, ${Math.round(low)} to ${Math.round(high)} m, ${Math.round((french / FINE / FINE) * 100)}% French model, ${Math.round(file.length / 1024)} KB`);
}
