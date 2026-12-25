// Builds data/terrain/<group>.backdrop.gz: the mountains around resorts that share a valley, coarsely, as one grid of heights.
// The 3D view lays it under and around the resort that is shown, so that neighbours stand where they really are and the camera can travel from one to the next.
// With `-- alps` it builds alps.backdrop.gz instead: all the resorts in one much coarser grid, for the journey between resorts far apart.
// Usage: npm run backdrop [-- alps]. Copernicus 30 m heights, about 45 MB per one-degree square into .cache/.
import { writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { RESORTS } from '../src/resorts.ts';
import { square, world } from './copernicus.ts';

/** Points per side, and the least side in metres. */
const N = 512, LEAST = 44_000, R = 6378137, rad = Math.PI / 180;
export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** One grid for all the resorts. Too many squares to hold at once, so each is read, laid into the grid and let go; a point is the mean of the heights about it. */
async function alps() {
  const M = 768, xs = RESORTS.map((r) => R * r.lon * rad), ys = RESORTS.map((r) => R * Math.log(Math.tan(Math.PI / 4 + (r.lat * rad) / 2)));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.cos(2 * Math.atan(Math.exp(cy / R)) - Math.PI / 2);
  const side = Math.max(x1 - x0, y1 - y0) * k + 110_000, cell = side / k / (M - 1), west = cx - side / k / 2, north = cy + side / k / 2;
  const lons = Array.from({ length: M }, (_, i) => (west + i * cell) / R / rad), lats = Array.from({ length: M }, (_, j) => (2 * Math.atan(Math.exp((north - j * cell) / R)) - Math.PI / 2) / rad);
  const h = new Float32Array(M * M), half = Math.max(1, Math.round((side / (M - 1) / 30) / 2));
  for (let lat = Math.floor(lats.at(-1)!); lat <= Math.floor(lats[0]!); lat++) for (let lon = Math.floor(lons[0]!); lon <= Math.floor(lons.at(-1)!); lon++) {
    const z = await square(lat, lon);
    for (let j = 0; j < M; j++) { if (Math.floor(lats[j]!) !== lat) continue; for (let i = 0; i < M; i++) {
      if (Math.floor(lons[i]!) !== lon) continue;
      const x = Math.round((lons[i]! - lon) * 3600), y = Math.round((lat + 1 - lats[j]!) * 3600); let sum = 0, n = 0;
      for (let b = Math.max(0, y - half); b <= Math.min(3599, y + half); b += 2) for (let a = Math.max(0, x - half); a <= Math.min(3599, x + half); a += 2) { sum += z[b * 3600 + a]!; n++; }
      h[j * M + i] = Math.max(0, sum / n);
    } }
    console.log(`N${lat} E${lon}`);
  }
  const q = new Int32Array(M * M), out = new Uint8Array(40 + 2 * M * M);
  new Float64Array(out.buffer, 0, 5).set([cx, cy, k, side, M]);
  for (let j = 0, o = 0; j < M; j++) for (let i = 0; i < M; i++, o++) {
    q[o] = Math.round(h[o]! * 4);
    const d = q[o]! - (i ? q[o - 1]! : 0) - (j ? q[o - M]! : 0) + (i && j ? q[o - M - 1]! : 0), e = (d << 1) ^ (d >> 31);
    if (e > 65535) throw new Error('alps: height step too large');
    out[40 + o] = e & 255; out[40 + M * M + o] = e >> 8;
  }
  const file = gzipSync(out, { level: 9 });
  await writeFile('data/terrain/alps.backdrop.gz', file);
  console.log(`Alps: ${(side / 1000).toFixed(0)} km, ${Math.round(side / (M - 1))} m a point, ${Math.round(file.length / 1024)} KB`);
}
if (process.argv.includes('alps')) { await alps(); process.exit(0); }


const groups = Map.groupBy(RESORTS.filter((r) => r.shared), (r) => r.shared!.name);
for (const [name, rs] of groups) {
  const xs = rs.map((r) => R * r.lon * rad), ys = rs.map((r) => R * Math.log(Math.tan(Math.PI / 4 + (r.lat * rad) / 2)));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const k = Math.cos(2 * Math.atan(Math.exp(cy / R)) - Math.PI / 2); // ground metres per map metre
  // Room around the outermost resorts for their own mountains (some 8 km each way) and for what is seen behind them.
  const side = Math.max(LEAST, Math.max(x1 - x0, y1 - y0) * k + 30_000), cell = side / k / (N - 1), west = cx - side / k / 2, north = cy + side / k / 2;
  const lons = Array.from({ length: N }, (_, i) => (west + i * cell) / R / rad), lats = Array.from({ length: N }, (_, j) => (2 * Math.atan(Math.exp((north - j * cell) / R)) - Math.PI / 2) / rad);
  const at = await world(lons, lats), q = new Int32Array(N * N), out = new Uint8Array(40 + 2 * N * N);
  new Float64Array(out.buffer, 0, 5).set([cx, cy, k, side, N]);
  let low = Infinity, high = -Infinity;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const h = Math.max(0, at(i, j)); low = Math.min(low, h); high = Math.max(high, h);
    // As in the relief: quarter metres, stored as the difference from what the neighbours suggest.
    q[o] = Math.round(h * 4);
    const d = q[o]! - (i ? q[o - 1]! : 0) - (j ? q[o - N]! : 0) + (i && j ? q[o - N - 1]! : 0), e = (d << 1) ^ (d >> 31);
    if (e > 65535) throw new Error(`${name}: height step too large`);
    out[40 + o] = e & 255; out[40 + N * N + o] = e >> 8;
  }
  const file = gzipSync(out, { level: 9 });
  await writeFile(`data/terrain/${slug(name)}.backdrop.gz`, file);
  console.log(`${name}: ${rs.length} resorts, ${(side / 1000).toFixed(1)} km, ${Math.round((side / (N - 1)))} m a point, ${Math.round(low)} to ${Math.round(high)} m, ${Math.round(file.length / 1024)} KB`);
}
