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
import { ridden } from './lifts.ts';
import type { Difficulty, LonLat, Resort, TerrainLift, TerrainPiste, TerrainRoute } from '../src/types.ts';
import { grid } from './ign.ts';

const CELL = 2, TILE = 1000;
interface Feature {
  geometry: { type: string; coordinates: unknown };
  properties: { id: string; name: string | null; difficulty?: string | null; uses?: string[]; liftType?: string; access?: string | null; sources?: unknown; oneway?: boolean | null; duration?: number | null; skiAreas: { properties: { name: string | null } }[] };
}
const COLOUR: Record<string, Difficulty> = { novice: 'green', easy: 'blue', intermediate: 'red', advanced: 'black', expert: 'black' };

const wanted = process.argv.slice(2);
const todo = RESORTS.filter((r) => !wanted.length || wanted.includes(r.id));
const areas = Map.groupBy(todo.flatMap((r) => r.areas.map((name) => ({ name, r }))), (a) => a.name);

const lineOf = (f: Feature) => (f.geometry.coordinates as number[][]).map((p) => [p[0]!, p[1]!] as LonLat);
/** Whether a line of a shared ski area belongs to this resort: a run by its middle, a lift by its lower end. */
function ours(r: Resort, f: Feature, [lon, lat]: LonLat): boolean {
  if (!r.divide) return true;
  const { ridge, side, across } = r.divide, i = Math.max(1, ridge.findIndex((p) => p[1] <= lat)), [a, b] = lat < ridge.at(-1)![1] ? ridge.slice(-2) as [LonLat, LonLat] : [ridge[i - 1]!, ridge[i]!];
  const east = lon >= a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (a[1] - lat) / (a[1] - b[1])));
  return (east !== across.includes(f.properties.name ?? '')) === (side === 'east');
}

/** Whether a run is one of the ways down of a resort that are no pistes. */
const wild = (r: Resort, text: string) => !!r.offPiste?.ways.some((way) => text.includes(`"${way}"`));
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
    if (![...areas.keys()].some((a) => line.includes(a)) && !(kind === 'runs' && todo.some((r) => wild(r, line)))) continue; // parsing every feature is slow
    const f = JSON.parse(line.trim().replace(/,$/, '')) as Feature;
    if (f.geometry.type !== 'LineString') continue;
    const l = lineOf(f), z = (f.geometry.coordinates as number[][]).map((c) => c[2]!), at = kind === 'runs' ? l[Math.floor(l.length / 2)]! : z[0]! <= z.at(-1)! ? l[0]! : l.at(-1)!;
    if (kind === 'runs') for (const r of todo) if (wild(r, line)) out.get(r.id)!.push(f);
    for (const r of new Set(f.properties.skiAreas.flatMap((a) => areas.get(a.properties.name ?? '') ?? []).map((a) => a.r))) if (!(kind === 'runs' && wild(r, line)) && ours(r, f, at)) out.get(r.id)!.push(f);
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

const round = (l: LonLat[]): LonLat[] => l.map(([lon, lat]) => [+lon.toFixed(5), +lat.toFixed(5)]);
/** Heights of lift stations come with the map. */
function liftOf(f: Feature): TerrainLift {
  const p = f.properties, z = (f.geometry.coordinates as number[][]).map((c) => c[2]!), xy = lineOf(f).map(([lon, lat]) => toLambert93(lon, lat)), up = z[0]! <= z.at(-1)!;
  const lengthM = xy.reduce((a, b, i) => (i ? a + Math.hypot(b[0] - xy[i - 1]![0], b[1] - xy[i - 1]![1]) : 0), 0);
  return {
    id: p.id, name: p.name ?? '', type: p.liftType ?? null, bottomM: Math.round(Math.min(z[0]!, z.at(-1)!)), topM: Math.round(Math.max(z[0]!, z.at(-1)!)), lengthM: Math.round(lengthM),
    seconds: p.duration ?? null, oneWay: p.oneway === true, line: round(up ? lineOf(f) : lineOf(f).toReversed()),
  };
}

await mkdir('data/terrain', { recursive: true });
await Promise.all(todo.map(async (r) => {
  const height = terrain(), pistes: TerrainPiste[] = [], routes: TerrainRoute[] = [];
  let short = 0;
  await Promise.all(runs.get(r.id)!.filter((f) => f.properties.uses?.includes('downhill')).map(async (run) => {
    const line = lineOf(run), xy = resample(line.map(([lon, lat]) => toLambert93(lon, lat)));
    const z = await Promise.all(xy.map(height)), m = measure(xy, z);
    if (!m) { short++; return; }
    const { reversed, ...figures } = m;
    if (reversed) z.reverse();
    const profile = Array.from({ length: 49 }, (_, i) => Math.round(z[Math.round((i / 48) * (z.length - 1))]!));
    if (wild(r, JSON.stringify(run.properties.sources ?? ''))) { routes.push({ id: run.properties.id, name: run.properties.name ?? '', lengthM: figures.lengthM, profile, line: round(reversed ? line.toReversed() : line) }); return; }
    pistes.push({
      id: run.properties.id, name: run.properties.name ?? '', difficulty: r.colours?.[run.properties.name ?? ''] ?? COLOUR[run.properties.difficulty ?? ''] ?? null, ...figures, profile,
      line: round(reversed ? line.toReversed() : line),
    });
  }));
  if (routes.length !== (r.offPiste?.ways.length ?? 0)) throw new Error(`${r.id}: ${routes.length} of ${r.offPiste?.ways.length ?? 0} ways off the pistes found`);
  if (!pistes.length && !routes.length) throw new Error(`${r.id}: no runs found, check "areas"`);
  const byName = (a: { name: string; id: string }, b: { name: string; id: string }) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  pistes.sort(byName); routes.sort((a, b) => b.lengthM - a.lengthM);
  // The map counts mountain railways as lifts too (the one that is ridden for its own sake comes from build-railway.ts), and small cabins that only carry the staff.
  const up = ridden(lifts.get(r.id)!.filter((f) => f.properties.liftType !== 'railway' && f.properties.access !== 'private' && !r.summerLifts?.includes(f.properties.name ?? '')).map(liftOf).map((l) => ({ ...l, topM: r.tops?.[l.name] ?? l.topM })).sort(byName));
  const head = { resort: r.id, builtAt: new Date().toISOString().slice(0, 10), sources: ['OpenSkiData / OpenStreetMap contributors (ODbL)', 'IGN LiDAR HD (Licence Ouverte 2.0)'] };
  const rows = (xs: unknown[]) => '[\n' + xs.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
  await writeFile(`data/terrain/${r.id}.json`, `${JSON.stringify(head).slice(0, -1)},"pistes":${rows(pistes)},"lifts":${rows(up)}${routes.length ? `,"routes":${rows(routes)}` : ''}}\n`);
  console.log(`${r.id}: ${pistes.length} runs, ${short} too short or without terrain, ${up.length} lifts, ${routes.length} ways off the pistes`);
}));
