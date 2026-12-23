// Builds data/terrain/<resort>.json: every downhill run with slope figures from the official French terrain model.
// Usage: npm run terrain [-- resort ...]. The first run downloads about 870 MB of map data into .cache/.
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { measure, resample, toLambert93 } from '../src/geo.ts';
import { RESORTS } from '../src/resorts.ts';
import type { Difficulty, TerrainPiste } from '../src/types.ts';

const RUNS = '.cache/runs.geojson', CELL = 2, TILE = 1000;
interface Run {
  geometry: { type: string; coordinates: unknown };
  properties: { id: string; name: string | null; difficulty: string | null; uses: string[]; skiAreas: { properties: { name: string | null } }[] };
}
const COLOUR: Record<string, Difficulty> = { novice: 'green', easy: 'blue', intermediate: 'red', advanced: 'black', expert: 'black' };

if (!existsSync(RUNS)) {
  await mkdir('.cache', { recursive: true });
  const res = await fetch('https://tiles.openskimap.org/geojson/runs.geojson');
  if (!res.ok || !res.body) throw new Error(`map data: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(RUNS + '.part'));
  await rename(RUNS + '.part', RUNS);
}

const wanted = process.argv.slice(2);
const todo = RESORTS.filter((r) => !wanted.length || wanted.includes(r.id));
const areas = new Map(todo.flatMap((r) => r.areas.map((a) => [a, r.id] as const)));
const picked = new Map<string, Run[]>(todo.map((r) => [r.id, []]));
for await (const line of createInterface({ input: createReadStream(RUNS), crlfDelay: Infinity })) {
  if (![...areas.keys()].some((a) => line.includes(a))) continue; // parsing all 230,000 runs is slow
  const run = JSON.parse(line.trim().replace(/,$/, '')) as Run;
  if (run.geometry.type !== 'LineString' || !run.properties.uses.includes('downhill')) continue;
  for (const id of new Set(run.properties.skiAreas.map((a) => areas.get(a.properties.name ?? '')))) if (id) picked.get(id)!.push(run);
}

/** Heights on a 2 m grid, fetched in tiles as they are needed. */
function terrain() {
  const tiles = new Map<string, Promise<Float32Array>>(), size = CELL * TILE;
  const load = async (tx: number, ty: number) => {
    const q = new URLSearchParams({
      SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', STYLES: 'normal', CRS: 'EPSG:2154', FORMAT: 'image/x-bil;bits=32',
      LAYERS: 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93', WIDTH: String(TILE), HEIGHT: String(TILE),
      BBOX: [tx * size, ty * size, (tx + 1) * size, (ty + 1) * size].join(','),
    });
    for (let tries = 1; ; tries++) {
      try {
        const res = await fetch(`https://data.geopf.fr/wms-r/wms?${q}`, { signal: AbortSignal.timeout(60_000) });
        const buf = await res.arrayBuffer();
        if (res.ok && buf.byteLength === TILE * TILE * 4) return new Float32Array(buf);
        throw new Error(`terrain tile ${tx},${ty}: HTTP ${res.status}, ${buf.byteLength} bytes`);
      } catch (e) { if (tries === 3) throw e; }
    }
  };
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
  await Promise.all(picked.get(r.id)!.map(async (run) => {
    const line = (run.geometry.coordinates as number[][]).map((p) => [p[0]!, p[1]!] as [number, number]);
    const xy = resample(line.map(([lon, lat]) => toLambert93(lon, lat)));
    const m = measure(xy, await Promise.all(xy.map(height)));
    if (!m) { short++; return; }
    pistes.push({
      id: run.properties.id, name: run.properties.name ?? '', difficulty: COLOUR[run.properties.difficulty ?? ''] ?? null, ...m,
      line: line.map(([lon, lat]) => [+lon.toFixed(5), +lat.toFixed(5)]),
    });
  }));
  if (!pistes.length) throw new Error(`${r.id}: no runs found, check "areas"`);
  pistes.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const head = { resort: r.id, builtAt: new Date().toISOString().slice(0, 10), sources: ['OpenSkiData / OpenStreetMap contributors (ODbL)', 'IGN LiDAR HD (Licence Ouverte 2.0)'] };
  await writeFile(`data/terrain/${r.id}.json`, JSON.stringify(head).slice(0, -1) + ',"pistes":[\n' + pistes.map((p) => JSON.stringify(p)).join(',\n') + '\n]}\n');
  console.log(`${r.id}: ${pistes.length} runs, ${short} too short or without terrain`);
}));
