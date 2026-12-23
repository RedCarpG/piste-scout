// Builds data/terrain/<resort>.json: every downhill run with slope figures from the official French terrain model.
// Also the lifts and a shaded background image.
// Usage: npm run terrain [-- resort ...]. The first run downloads about 1 GB of map data into .cache/.
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import sharp from 'sharp';
import { measure, resample, toLambert93 } from '../src/geo.ts';
import { RESORTS } from '../src/resorts.ts';
import type { Difficulty, LonLat, TerrainFile, TerrainLift, TerrainPiste } from '../src/types.ts';

const CELL = 2, TILE = 1000;
interface Feature {
  geometry: { type: string; coordinates: unknown };
  properties: { id: string; name: string | null; difficulty?: string | null; uses?: string[]; liftType?: string; skiAreas: { properties: { name: string | null } }[] };
}
const COLOUR: Record<string, Difficulty> = { novice: 'green', easy: 'blue', intermediate: 'red', advanced: 'black', expert: 'black' };

const wanted = process.argv.slice(2);
const todo = RESORTS.filter((r) => !wanted.length || wanted.includes(r.id));
const areas = new Map(todo.flatMap((r) => r.areas.map((a) => [a, r.id] as const)));

/** Line features of the wanted resorts, by resort. */
async function features(kind: 'runs' | 'lifts'): Promise<Map<string, Feature[]>> {
  const file = `.cache/${kind}.geojson`;
  if (!existsSync(file)) {
    await mkdir('.cache', { recursive: true });
    const res = await fetch(`https://tiles.openskimap.org/geojson/${kind}.geojson`);
    if (!res.ok || !res.body) throw new Error(`${kind}: HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body as never), createWriteStream(file + '.part'));
    await rename(file + '.part', file);
  }
  const out = new Map<string, Feature[]>(todo.map((r) => [r.id, []]));
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (![...areas.keys()].some((a) => line.includes(a))) continue; // parsing every feature is slow
    const f = JSON.parse(line.trim().replace(/,$/, '')) as Feature;
    if (f.geometry.type !== 'LineString') continue;
    for (const id of new Set(f.properties.skiAreas.map((a) => areas.get(a.properties.name ?? '')))) if (id) out.get(id)!.push(f);
  }
  return out;
}
const [runs, lifts] = await Promise.all([features('runs'), features('lifts')]);

async function grid(crs: string, bbox: number[], width: number, height: number): Promise<Float32Array> {
  const q = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', STYLES: 'normal', CRS: crs, FORMAT: 'image/x-bil;bits=32',
    LAYERS: 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93', WIDTH: String(width), HEIGHT: String(height), BBOX: bbox.join(','),
  });
  for (let tries = 1; ; tries++) {
    try {
      const res = await fetch(`https://data.geopf.fr/wms-r/wms?${q}`, { signal: AbortSignal.timeout(60_000) });
      const buf = await res.arrayBuffer();
      if (res.ok && buf.byteLength === width * height * 4) return new Float32Array(buf);
      throw new Error(`terrain ${bbox.join(',')}: HTTP ${res.status}, ${buf.byteLength} bytes`);
    } catch (e) { if (tries === 3) throw e; }
  }
}

const R = 6378137, rad = Math.PI / 180;
const toMercator = ([lon, lat]: LonLat): LonLat => [R * lon * rad, R * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2))];
const fromMercator = ([x, y]: LonLat): LonLat => [x / R / rad, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / rad];

/** Snow-toned relief under all lines, in the projection web maps use. */
async function relief(lines: LonLat[][], file: string): Promise<TerrainFile['bounds']> {
  const pts = lines.flat().map(toMercator), margin = 900;
  const x0 = Math.min(...pts.map((p) => p[0])) - margin, x1 = Math.max(...pts.map((p) => p[0])) + margin;
  const y0 = Math.min(...pts.map((p) => p[1])) - margin, y1 = Math.max(...pts.map((p) => p[1])) + margin;
  const cell = Math.max(6, Math.max(x1 - x0, y1 - y0) / 2600), w = Math.floor((x1 - x0) / cell), h = Math.floor((y1 - y0) / cell);
  const z = new Float32Array(w * h), jobs: Promise<void>[] = [];
  for (let i = 0; i < w; i += TILE) for (let j = 0; j < h; j += TILE) {
    const tw = Math.min(TILE, w - i), th = Math.min(TILE, h - j);
    jobs.push(grid('EPSG:3857', [x0 + i * cell, y1 - (j + th) * cell, x0 + (i + tw) * cell, y1 - j * cell], tw, th).then((t) => {
      for (let r = 0; r < th; r++) z.set(t.subarray(r * tw, (r + 1) * tw), (j + r) * w + i);
    }));
  }
  await Promise.all(jobs);
  const ground = cell * Math.cos(fromMercator([x0, y0])[1] * rad), rgb = Buffer.alloc(w * h * 3);
  const shade = (nx: number, ny: number, nz: number, az: number, alt: number) =>
    Math.max(0, nx * Math.sin(az * rad) * Math.cos(alt * rad) + ny * Math.cos(az * rad) * Math.cos(alt * rad) + nz * Math.sin(alt * rad));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const here = z[j * w + i]!;
    // The model ends at the border; treat the other side as level instead of a cliff.
    const at = (a: number, b: number) => { const v = z[Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a))]!; return Math.abs(v - here) > 150 ? here : v; };
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * ground), dy = (at(i, j - 1) - at(i, j + 1)) / (2 * ground), len = Math.hypot(dx, dy, 1);
    const light = 0.7 * shade(-dx / len, -dy / len, 1 / len, 315, 40) + 0.3 * shade(-dx / len, -dy / len, 1 / len, 45, 60);
    const t = Math.min(1, light / 0.72), rock = Math.min(1, Math.max(0, (Math.hypot(dx, dy) - 0.85) / 0.6)) * 0.45, o = (j * w + i) * 3;
    [[150, 251, 118], [168, 252, 122], [196, 255, 132]].forEach(([dark, snow, stone], k) => { rgb[o + k] = Math.round((dark! + (snow! - dark!) * t) * (1 - rock) + stone! * rock * (0.6 + 0.4 * t)); });
  }
  await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 72 }).toFile(file);
  const [west, south] = fromMercator([x0, y1 - h * cell]), [east, north] = fromMercator([x0 + w * cell, y1]);
  return [west, south, east, north].map((v) => +v.toFixed(6)) as TerrainFile['bounds'];
}

/** Heights on a 2 m grid, fetched in tiles as they are needed. */
function terrain() {
  const tiles = new Map<string, Promise<Float32Array>>(), size = CELL * TILE;
  const load = (tx: number, ty: number) => grid('EPSG:2154', [tx * size, ty * size, (tx + 1) * size, (ty + 1) * size], TILE, TILE);
  const cell = async (cx: number, cy: number) => {
    const tx = Math.floor(cx / TILE), ty = Math.floor(cy / TILE), key = `${tx},${ty}`;
    if (!tiles.has(key)) tiles.set(key, load(tx, ty));
    const v = (await tiles.get(key)!)[(TILE - 1 - (cy - ty * TILE)) * TILE + (cx - tx * TILE)]!;
    return v < -100 ? NaN : v; // outside coverage
  };
  return async ([x, y]: [number, number]) => {
    const fx = x / CELL - 0.5, fy = y / CELL - 0.5, cx = Math.floor(fx), cy = Math.floor(fy), u = fx - cx, v = fy - cy;
    const [a, b, c, d] = await Promise.all([cell(cx, cy), cell(cx + 1, cy), cell(cx, cy + 1), cell(cx + 1, cy + 1)]);
    return a! * (1 - u) * (1 - v) + b! * u * (1 - v) + c! * (1 - u) * v + d! * u * v;
  };
}

await mkdir('data/terrain', { recursive: true });
await Promise.all(todo.map(async (r) => {
  const height = terrain(), pistes: TerrainPiste[] = [];
  let short = 0;
  const round = (l: LonLat[]): LonLat[] => l.map(([lon, lat]) => [+lon.toFixed(5), +lat.toFixed(5)]);
  const lineOf = (f: Feature) => (f.geometry.coordinates as number[][]).map((p) => [p[0]!, p[1]!] as LonLat);
  await Promise.all(runs.get(r.id)!.filter((f) => f.properties.uses?.includes('downhill')).map(async (run) => {
    const line = lineOf(run), xy = resample(line.map(([lon, lat]) => toLambert93(lon, lat)));
    const m = measure(xy, await Promise.all(xy.map(height)));
    if (!m) { short++; return; }
    const { reversed, ...figures } = m;
    pistes.push({
      id: run.properties.id, name: run.properties.name ?? '', difficulty: COLOUR[run.properties.difficulty ?? ''] ?? null, ...figures,
      line: round(reversed ? line.toReversed() : line),
    });
  }));
  if (!pistes.length) throw new Error(`${r.id}: no runs found, check "areas"`);
  const byName = (a: { name: string; id: string }, b: { name: string; id: string }) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  pistes.sort(byName);
  const up: TerrainLift[] = lifts.get(r.id)!.map((f) => ({ id: f.properties.id, name: f.properties.name ?? '', type: f.properties.liftType ?? null, line: round(lineOf(f)) })).sort(byName);
  const bounds = await relief([...pistes, ...up].map((x) => x.line), `data/terrain/${r.id}.webp`);
  const head = { resort: r.id, builtAt: new Date().toISOString().slice(0, 10), sources: ['OpenSkiData / OpenStreetMap contributors (ODbL)', 'IGN LiDAR HD (Licence Ouverte 2.0)'], bounds };
  const rows = (xs: unknown[]) => '[\n' + xs.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
  await writeFile(`data/terrain/${r.id}.json`, `${JSON.stringify(head).slice(0, -1)},"pistes":${rows(pistes)},"lifts":${rows(up)}}\n`);
  console.log(`${r.id}: ${pistes.length} runs, ${short} too short or without terrain, ${up.length} lifts`);
}));
