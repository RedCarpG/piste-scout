// Builds data/terrain/<resort>.json: every downhill run with slope figures from the official French terrain model.
// Also the lifts. build-relief.ts then makes the mountain they are drawn on.
// Usage: npm run terrain [-- resort ...]. The first run downloads about 1 GB of map data into .cache/.
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { measure, resample, toLambert93 } from '../src/geo.ts';
import { RESORTS } from '../src/resorts.ts';
import type { Difficulty, LonLat, TerrainFile, TerrainLift, TerrainPiste } from '../src/types.ts';
import { grid } from './ign.ts';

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
    const z = await Promise.all(xy.map(height)), m = measure(xy, z);
    if (!m) { short++; return; }
    const { reversed, ...figures } = m;
    if (reversed) z.reverse();
    const profile = Array.from({ length: 49 }, (_, i) => Math.round(z[Math.round((i / 48) * (z.length - 1))]!));
    pistes.push({
      id: run.properties.id, name: run.properties.name ?? '', difficulty: COLOUR[run.properties.difficulty ?? ''] ?? null, ...figures, profile,
      line: round(reversed ? line.toReversed() : line),
    });
  }));
  if (!pistes.length) throw new Error(`${r.id}: no runs found, check "areas"`);
  const byName = (a: { name: string; id: string }, b: { name: string; id: string }) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  pistes.sort(byName);
  const up: TerrainLift[] = lifts.get(r.id)!.map((f) => ({ id: f.properties.id, name: f.properties.name ?? '', type: f.properties.liftType ?? null, line: round(lineOf(f)) })).sort(byName);
  const head = { resort: r.id, builtAt: new Date().toISOString().slice(0, 10), sources: ['OpenSkiData / OpenStreetMap contributors (ODbL)', 'IGN LiDAR HD (Licence Ouverte 2.0)'] };
  const rows = (xs: unknown[]) => '[\n' + xs.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
  await writeFile(`data/terrain/${r.id}.json`, `${JSON.stringify(head).slice(0, -1)},"pistes":${rows(pistes)},"lifts":${rows(up)}}\n`);
  console.log(`${r.id}: ${pistes.length} runs, ${short} too short or without terrain, ${up.length} lifts`);
}));
