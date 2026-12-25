// Adds the places of the pylons to the lifts in data/terrain/<resort>.json.
// Usage: node scripts/build-pylons.ts <file>. The file lists, by resort, OpenStreetMap points with class "pylon"
// (GeoJSON point geometry), as taken from Overture Maps base/infrastructure. A pylon belongs to the lift whose line
// passes within 15 m of it. Run it again after `npm run terrain`, which writes the lifts without them.
import { readFile, writeFile } from 'node:fs/promises';
import { RESORTS } from '../src/resorts.ts';
import type { LonLat, TerrainFile } from '../src/types.ts';

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/build-pylons.ts <file>');
const found = JSON.parse(await readFile(file, 'utf8')) as { source: string; resorts: Record<string, { class: string; geometry: { type: string; coordinates: LonLat } }[]> };
const NEAR = 15;

for (const r of RESORTS.filter((x) => found.resorts[x.id])) {
  const points = found.resorts[r.id]!.filter((p) => p.class === 'pylon' && p.geometry.type === 'Point').map((p) => p.geometry.coordinates);
  const path = `data/terrain/${r.id}.json`, t = JSON.parse(await readFile(path, 'utf8')) as TerrainFile;
  // Metres on a flat sheet around the resort: exact enough over a few kilometres.
  const [lon0, lat0] = t.lifts[0]?.line[0] ?? [0, 0], kx = 111_320 * Math.cos((lat0 * Math.PI) / 180), flat = ([lon, lat]: LonLat): [number, number] => [(lon - lon0) * kx, (lat - lat0) * 110_540];
  const far = (p: [number, number], line: LonLat[]) => {
    let best = Infinity;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = flat(line[i - 1]!), [c, d] = flat(line[i]!), u = Math.max(0, Math.min(1, ((p[0] - a) * (c - a) + (p[1] - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
      best = Math.min(best, Math.hypot(a + (c - a) * u - p[0], b + (d - b) * u - p[1]));
    }
    return best;
  };
  for (const l of t.lifts) delete l.pylons;
  let placed = 0;
  for (const at of points) {
    const p = flat(at), [d, lift] = t.lifts.map((l) => [far(p, l.line), l] as const).sort((x, y) => x[0] - y[0])[0] ?? [Infinity, null];
    if (!lift || d > NEAR) continue;
    (lift.pylons ??= []).push([+at[0].toFixed(5), +at[1].toFixed(5)]); placed++;
  }
  if (placed && !t.sources.some((s) => s.includes('Overture'))) t.sources.push('Overture Maps / OpenStreetMap contributors (ODbL)');
  const { pistes, lifts, routes, ...head } = t, rows = (xs: unknown[]) => '[\n' + xs.map((x) => JSON.stringify(x)).join(',\n') + '\n]';
  await writeFile(path, `${JSON.stringify(head).slice(0, -1)},"pistes":${rows(pistes)},"lifts":${rows(lifts)}${routes ? `,"routes":${rows(routes)}` : ''}}\n`);
  console.log(`${r.id}: ${placed} of ${points.length} pylons on ${t.lifts.filter((l) => l.pylons).length} of ${t.lifts.length} lifts`);
}
