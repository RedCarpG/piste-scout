// Adds the mountain railway of a resort to the lifts in data/terrain/<resort>.json: OpenSkiData has none.
// Usage: node scripts/build-railway.ts, after `npm run relief`. Run it again after `npm run terrain`, which writes the lifts without it.
// The track comes in many pieces from Overture Maps, with several in the stations: the shortest way over them is the line.
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { RESORTS } from '../src/resorts.ts';
import type { LonLat, TerrainFile, TerrainLift } from '../src/types.ts';
import { newest, read, type Box } from './overture.ts';

const N = 1000, R = 6378137, rad = Math.PI / 180;
const metres = (a: LonLat, b: LonLat) => Math.hypot((a[0] - b[0]) * 111_320 * Math.cos(a[1] * rad), (a[1] - b[1]) * 110_574);

/** Heights of the coarse mountain, written by build-relief.ts. */
async function ground(id: string) {
  const b = new Uint8Array(gunzipSync(await readFile(`data/terrain/${id}.relief.gz`))), [cx, cy, k, side] = new Float64Array(b.buffer, b.byteOffset, 4) as unknown as [number, number, number, number], q = new Int32Array(N * N);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const v = b[32 + o]! | (b[32 + N * N + o]! << 8); q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1]! : 0) + (j ? q[o - N]! : 0) - (i && j ? q[o - N - 1]! : 0); }
  const step = side / (N - 1), at = (v: number) => Math.round((v + side / 2) / step);
  return ([lon, lat]: LonLat) => q[at(-(R * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2)) - cy) * k) * N + at((R * lon * rad - cx) * k)]! / 4;
}

/** The shortest way over the pieces, from the point nearest to `from` to the one nearest to `to`. */
function way(pieces: LonLat[][], from: LonLat, to: LonLat): LonLat[] {
  const next = new Map<string, [string, number][]>(), at = new Map<string, LonLat>(), link = (a: string, b: string, d: number) => { next.set(a, [...(next.get(a) ?? []), [b, d]]); };
  for (const l of pieces) l.forEach((p, i) => { at.set(`${p}`, p); if (i) { const q = l[i - 1]!, d = metres(p, q); link(`${p}`, `${q}`, d); link(`${q}`, `${p}`, d); } });
  const near = (p: LonLat) => [...at].reduce((a, b) => (metres(b[1], p) < metres(a[1], p) ? b : a))[0], start = near(from), end = near(to);
  const far = new Map([[start, 0]]), back = new Map<string, string>(), todo = new Set([start]);
  while (todo.size) {
    const here = [...todo].reduce((a, b) => (far.get(b)! < far.get(a)! ? b : a)); todo.delete(here);
    if (here === end) break;
    for (const [n, d] of next.get(here) ?? []) if (far.get(here)! + d < (far.get(n) ?? Infinity)) { far.set(n, far.get(here)! + d); back.set(n, here); todo.add(n); }
  }
  if (!far.has(end)) throw new Error('the pieces of the track do not join');
  const out: LonLat[] = [];
  for (let k: string | undefined = end; k; k = back.get(k)) out.unshift(at.get(k)!);
  return out;
}

for (const r of RESORTS) {
  if (!r.railway) continue;
  const { name, from, to } = r.railway, box: Box = [Math.min(from[0], to[0]) - 0.01, Math.min(from[1], to[1]) - 0.01, Math.max(from[0], to[0]) + 0.01, Math.max(from[1], to[1]) + 0.01];
  const rows = await read(process.env.OVERTURE ?? await newest(), 'transportation', 'segment', ['subtype', 'names'], [box]);
  const pieces = rows.filter((x) => x.subtype === 'rail' && x.geometry.type === 'LineString' && (x.names as { primary?: string } | null)?.primary === name).map((x) => x.geometry.coordinates as LonLat[]);
  const line = way(pieces, from, to).map(([lon, lat]): LonLat => [+lon.toFixed(5), +lat.toFixed(5)]), high = await ground(r.id);
  const lift: TerrainLift = { id: `railway-${r.id}`, name, type: 'railway', bottomM: Math.round(high(line[0]!)), topM: Math.round(high(line.at(-1)!)), lengthM: Math.round(line.reduce((a, p, i) => (i ? a + metres(p, line[i - 1]!) : 0), 0)), seconds: null, oneWay: false, line };
  const path = `data/terrain/${r.id}.json`, t = JSON.parse(await readFile(path, 'utf8')) as TerrainFile, { pistes, lifts, routes, ...head } = t, list = (xs: unknown[]) => '[\n' + xs.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
  if (!head.sources.some((s) => s.includes('Overture'))) head.sources.push('Overture Maps / OpenStreetMap contributors (ODbL)');
  await writeFile(path, `${JSON.stringify(head).slice(0, -1)},"pistes":${list(pistes)},"lifts":${list([...lifts.filter((l) => l.id !== lift.id), lift])}${routes ? `,"routes":${list(routes)}` : ''}}\n`);
  console.log(`${r.id}: ${name}, ${lift.lengthM} m, ${lift.bottomM} to ${lift.topM} m, ${line.length} points`);
}
