// Builds data/terrain/<resort>.scene.gz: what stands and lies on the mountain close up: buildings, roads, the width of the pistes, bare rock.
// Usage: npm run scene [-- resort ...], after npm run detail. Reads about 100 MB from Overture Maps the first time, kept in .cache/.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { RESORTS } from '../src/resorts.ts';
import { loadTerrain } from '../src/terrain.ts';
import { newest, read, type Box, type Row } from './overture.ts';

type P = [number, number];
const R = 6378137, rad = Math.PI / 180;
/** Distances in the picture are kept up to this many metres, in steps of a quarter of a metre. */
const REACH = 31;
/** Half the width of a piste where nothing shows how wide it is, and the least it is drawn with, in metres. */
const HALF = 11, LEAST = 4;
/** Width in metres of roads that are cleared in winter. Tracks and paths lie under the snow. */
const ROADS: Record<string, number> = { motorway: 10, trunk: 8, primary: 7, secondary: 6.5, tertiary: 6, residential: 5, unclassified: 5, living_street: 5, service: 4 };

const unpack = async (file: string) => new Uint8Array(gunzipSync(await readFile(file)));
/** The frame of build-relief.ts and the finer grid of build-detail.ts: metres east and south of the middle. */
async function frame(id: string) {
  const a = await unpack(`data/terrain/${id}.relief.gz`), [cx, cy, k] = new Float64Array(a.buffer, a.byteOffset, 4) as unknown as [number, number, number];
  const b = await unpack(`data/terrain/${id}.detail.gz`), [x, z, cell, w, h] = new Float64Array(b.buffer, b.byteOffset, 6) as unknown as [number, number, number, number, number];
  const place = ([lon, lat]: readonly number[]): P => [(R * lon! * rad - cx) * k, -(R * Math.log(Math.tan(Math.PI / 4 + (lat! * rad) / 2)) - cy) * k];
  const back = (px: number, pz: number): P => [(px / k + cx) / R / rad, (2 * Math.atan(Math.exp((cy - pz / k) / R)) - Math.PI / 2) / rad];
  const x1 = x + (w - 1) * cell, z1 = z + (h - 1) * cell, box: Box = [...back(x, z1), ...back(x1, z)];
  return { place, box, x, z, x1, z1, cell, w, h, high: b.subarray(48 + 2 * w * h, 48 + 3 * w * h) };
}

const wanted = process.argv.slice(2), todo = RESORTS.filter((r) => !wanted.length || wanted.includes(r.id));
const frames = new Map(await Promise.all(RESORTS.map(async (r) => [r.id, await frame(r.id)] as const)));
const boxes = [...frames.values()].map((f) => f.box);
await mkdir('.cache', { recursive: true });
/** The kept files hold only what lies in the boxes they were read for. */
const patch = createHash('sha1').update(JSON.stringify(boxes)).digest('hex').slice(0, 8);
const release = process.env.OVERTURE ?? await newest();
async function rows(theme: string, type: string, columns: string[]): Promise<Row[]> {
  const file = `.cache/overture-${release}-${patch}-${type}.json`;
  if (!existsSync(file)) await writeFile(file, JSON.stringify(await read(release, theme, type, columns, boxes), (_, v: unknown) => (typeof v === 'bigint' ? Number(v) : v)));
  return JSON.parse(await readFile(file, 'utf8')) as Row[];
}
const [buildings, segments, uses, lands, signs] = await Promise.all([
  rows('buildings', 'building', ['height', 'num_floors', 'class', 'is_underground', 'roof_shape']), rows('transportation', 'segment', ['class', 'subclass', 'road_flags', 'width_rules']),
  rows('base', 'land_use', ['class', 'source_tags']), rows('base', 'land', ['class']), rows('base', 'infrastructure', ['class']),
]);

/** Rings of a shape, holes included; nothing for lines. */
const polygons = (g: Row['geometry']): number[][][][] => (g.type === 'Polygon' ? [g.coordinates as number[][][]] : g.type === 'MultiPolygon' ? g.coordinates as number[][][][] : []);
const lines = (g: Row['geometry']): number[][][] => (g.type === 'LineString' ? [g.coordinates as number[][]] : g.type === 'MultiLineString' ? g.coordinates as number[][][] : []);
const inside = (rings: P[][], x: number, z: number) => { let on = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i]!, [c, d] = r[j]!; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on; } return on; };
const area = (r: P[]) => r.reduce((s, [a, b], i) => { const [c, d] = r[(i + 1) % r.length]!; return s + a * d - c * b; }, 0) / 2;
const round = (v: number) => Math.round(v * 10) / 10;
/** Leaves out points that lie within `by` metres of the line between the others. */
function simple(l: P[], by: number): P[] {
  if (l.length < 3) return l;
  const [a, b] = [l[0]!, l.at(-1)!], len = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0;
  l.forEach((p, i) => { const d = len > 0.01 ? Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > far) { far = d; at = i; } });
  return far <= by ? [a, b] : [...simple(l.slice(0, at + 1), by).slice(0, -1), ...simple(l.slice(at), by)];
}
/** The narrowest rectangle around a shape: its four corners, starting along the long side. */
function rectangle(r: P[]): { corners: P[]; long: number; short: number } {
  let best = { corners: r, long: 0, short: 0 }, least = Infinity;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = [r[i]!, r[(i + 1) % r.length]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
    const u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s = r.map((p) => p[0] * u[0] + p[1] * u[1]), t = r.map((p) => -p[0] * u[1] + p[1] * u[0]);
    const [s0, s1, t0, t1] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)], size = (s1 - s0) * (t1 - t0);
    if (size >= least) continue;
    least = size;
    const at = (p: number, q: number): P => [p * u[0] - q * u[1], p * u[1] + q * u[0]];
    const c = s1 - s0 >= t1 - t0 ? [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)] : [at(s1, t0), at(s1, t1), at(s0, t1), at(s0, t0)];
    best = { corners: c, long: Math.max(s1 - s0, t1 - t0), short: Math.min(s1 - s0, t1 - t0) };
  }
  return best;
}

for (const r of todo) {
  const f = frames.get(r.id)!, { x: x0, z: z0, cell, w, h, high } = f, t = await loadTerrain(r.id), n = w * h;
  const canopy = (x: number, z: number) => { const i = Math.round((x - x0) / cell), j = Math.round((z - z0) / cell); return i < 0 || j < 0 || i >= w || j >= h ? 0 : high[j * w + i]!; };
  const near = (b: Row['bbox']) => { const [w_, s, e, n_] = f.box; return b.xmin <= e && b.xmax >= w_ && b.ymin <= n_ && b.ymax >= s; };
  const within = ([x, z]: P) => x > x0 && x < f.x1 && z > z0 && z < f.z1;
  /** Calls back for the points of the grid in a box, and `by` metres around it. */
  const cells = (pts: P[], by: number, each: (o: number, x: number, z: number) => void) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of pts) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
    const i0 = Math.max(0, Math.ceil((a - by - x0) / cell)), i1 = Math.min(w - 1, Math.floor((c + by - x0) / cell)), j0 = Math.max(0, Math.ceil((b - by - z0) / cell)), j1 = Math.min(h - 1, Math.floor((d + by - z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(j * w + i, x0 + i * cell, z0 + j * cell);
  };
  /** Calls back for the points of the grid inside a shape, row by row: rock faces are so large that asking `inside` for each point takes many minutes. */
  const covered = (rings: P[][], each: (o: number) => void) => {
    let top = Infinity, low = -Infinity; for (const [, z] of rings[0]!) { top = Math.min(top, z); low = Math.max(low, z); }
    for (let j = Math.max(0, Math.ceil((top - z0) / cell)); j <= Math.min(h - 1, Math.floor((low - z0) / cell)); j++) {
      const z = z0 + j * cell, cuts: number[] = [];
      for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const [a, b] = r[i]!, [c, d] = r[k]!; if (b > z !== d > z) cuts.push(((c - a) * (z - b)) / (d - b) + a); }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.ceil((cuts[c]! - x0) / cell)); i < w && x0 + i * cell < cuts[c + 1]!; i++) each(j * w + i);
    }
  };
  /** How far inside a shape each point lies, in metres; outside it is negative. */
  const fill = (into: Float32Array, rings: P[][], mark?: (o: number) => void) => {
    const box = rings[0]!, gap = new Map<number, number>();
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!, dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz || 1;
      cells([p, q], REACH, (o, x, z) => { const s = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / l)), d = Math.hypot(x - p[0] - s * dx, z - p[1] - s * dz); if (d < (gap.get(o) ?? REACH)) gap.set(o, d); });
    }
    cells(box, REACH, (o, x, z) => { const on = inside(rings, x, z), d = gap.get(o) ?? REACH, v = on ? d : -d; if (v > into[o]!) into[o] = v; if (on) mark?.(o); });
  };
  const piste = new Float32Array(n).fill(-REACH), paved = new Float32Array(n).fill(-REACH), rock = new Uint8Array(n), groomed = new Uint8Array(n);
  const shape = (row: Row) => polygons(row.geometry).map((p) => p.map((ring) => ring.slice(0, -1).map(f.place)));

  // Pistes: the drawn outline where the map has one. Elsewhere as wide as the gap in the wood, or a usual width where there is no wood.
  const rough = (row: Row) => /backcountry|mogul|no/.test((row.source_tags as Record<string, string> | null)?.['piste:grooming'] ?? '');
  const outlined = uses.filter((u) => near(u.bbox) && u.class === 'downhill').flatMap((u) => shape(u).map((rings) => ({ rings, rough: rough(u) })));
  for (const o of outlined) fill(piste, o.rings, (at) => { if (!o.rough) groomed[at] = 255; });
  const wild = uses.filter((u) => near(u.bbox) && u.class === 'downhill' && rough(u)).flatMap((u) => lines(u.geometry)).map((l) => l.map(f.place));
  const nearLine = (l: P[], x: number, z: number) => l.some((p, i) => { if (!i) return false; const q = l[i - 1]!, dx = p[0] - q[0], dz = p[1] - q[1], s = Math.min(1, Math.max(0, ((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - q[0] - s * dx, z - q[1] - s * dz) < 3; });
  let shown = 0, guessed = 0;
  for (const p of t.pistes) {
    const c = p.line.map(f.place), pts: P[] = [];
    for (let i = 1; i < c.length; i++) { const [a, b] = [c[i - 1]!, c[i]!], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)); for (let k = i === 1 ? 0 : 1; k <= m; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m]); }
    const mid = pts[pts.length >> 1]!, flat = !wild.some((l) => nearLine(l, mid[0], mid[1]));
    const sides = pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      return [1, -1].map((s) => { let d = LEAST; while (d < 24 && canopy(q[0] + nx * s * d, q[1] + nz * s * d) < 3) d += 1; return d; }) as P;
    });
    // A gap wider than 24 m on one side is open ground: there the usual width counts.
    const wide = sides.map((s) => s.map((d) => (d >= 24 ? HALF : Math.max(LEAST, d - 1))) as P);
    const soft = wide.map((_, i) => [0, 1].map((s) => { let sum = 0, m = 0; for (let k = Math.max(0, i - 4); k <= Math.min(wide.length - 1, i + 4); k++) { sum += wide[k]![s]!; m++; } return Math.min(sum / m, 20); }) as P);
    const known = pts.map(([x, z]) => outlined.some((o) => inside(o.rings, x, z)));
    for (let i = 1; i < pts.length; i++) {
      if (known[i] && known[i - 1]) { shown++; continue; }
      guessed++;
      const a = pts[i - 1]!, b = pts[i]!, dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1;
      cells([a, b], REACH, (o, x, z) => {
        const s = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l)), side = (x - a[0]) * -dz + (z - a[1]) * dx > 0 ? 0 : 1, d = Math.hypot(x - a[0] - s * dx, z - a[1] - s * dz);
        const v = Math.max(-REACH, soft[i - 1]![side] * (1 - s) + soft[i]![side] * s - d);
        if (v > piste[o]!) piste[o] = v; if (v > -4 && flat) groomed[o] = 255;
      });
    }
  }
  for (const s of signs) if (near(s.bbox) && s.class === 'parking') for (const rings of shape(s)) fill(paved, rings);
  // Rock: the areas on the map, softened at the edge; scree counts for less, it lies under the snow sooner.
  for (const l of lands) if (near(l.bbox)) {
    const v = ({ bare_rock: 255, rock: 255, cliff: 255, stone: 200, scree: 120, shingle: 90 } as Record<string, number>)[l.class as string]; if (!v) continue;
    for (const rings of shape(l)) covered(rings, (o) => { rock[o] = Math.max(rock[o]!, v); });
    if (l.class === 'cliff') for (const line of lines(l.geometry)) { const c = line.map(f.place); for (let i = 1; i < c.length; i++) { const a = c[i - 1]!, b = c[i]!, dx = b[0] - a[0], dz = b[1] - a[1]; cells([a, b], 9, (o, x, z) => { const s = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a[0] - s * dx, z - a[1] - s * dz) < 9) rock[o] = 255; }); } }
  }

  // Buildings: outline from the map, height from the laser scan (the 80th percentile inside), else from the map, else 5 m.
  let measured = 0;
  const houses: number[][] = [];
  for (const b of buildings) if (near(b.bbox) && !b.is_underground) for (const [outer] of shape(b)) {
    if (!outer || !outer.every(within)) continue;
    const ring = simple([...outer, outer[0]!], 0.3).slice(0, -1), size = Math.abs(area(ring)); if (ring.length < 3 || size < 14) continue;
    const seen: number[] = []; cells(ring, 0, (o, x, z) => { if (high[o]! >= 2 && inside([ring], x, z)) seen.push(high[o]!); }); seen.sort((a, c) => a - c);
    if (seen.length) measured++;
    const tall = seen.length ? seen[Math.floor(seen.length * 0.8)]! : Number(b.height) || Number(b.num_floors) * 3 || 5;
    // A house that nearly fills its rectangle gets a gable roof along its long side; what is large or many-cornered a flat one.
    const box = rectangle(ring), gable = size / (box.long * box.short) > 0.82 && box.short < 20 && size < 700 && b.roof_shape !== 'flat', shape_ = gable ? box.corners : area(ring) < 0 ? ring.reverse() : ring;
    houses.push([+gable, round(Math.min(Math.max(tall, 2.5), 60)), ...shape_.flat().map(round)]);
  }

  // Roads, cut where they run in a tunnel or for some way under a piste.
  const roads: number[][] = [];
  const under = ([x, z]: P) => { const i = Math.round((x - x0) / cell), j = Math.round((z - z0) / cell); return piste[j * w + i]! > 2; };
  for (const s of segments) {
    const usual = ROADS[s.class as string]; if (!usual || s.subclass === 'parking_aisle' || !near(s.bbox)) continue;
    const flags = (s.road_flags as { values: string[]; between: P | null }[] | null) ?? [], ruled = (s.width_rules as { value: number }[] | null)?.[0]?.value, width = ruled && ruled < 20 ? ruled : s.subclass === 'driveway' ? 3 : usual;
    const on = (what: string, at: number) => flags.some((g) => g.values.includes(what) && at >= (g.between?.[0] ?? 0) && at <= (g.between?.[1] ?? 1));
    for (const line of lines(s.geometry)) {
      const c = line.map(f.place), total = c.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - c[i - 1]![0], p[1] - c[i - 1]![1]) : 0), 0), pts: { p: P; bridge: boolean; hide: boolean; snow: boolean }[] = []; let run = 0;
      for (let i = 1; i < c.length; i++) { const a = c[i - 1]!, b = c[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 6)); for (let k = i === 1 ? 0 : 1; k <= m; k++) { const p: P = [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m], at = (run + (l * k) / m) / total; pts.push({ p, bridge: on('is_bridge', at), hide: on('is_tunnel', at) || !within(p), snow: within(p) && under(p) }); } run += l; }
      for (let i = 0; i < pts.length;) { let j = i; while (j < pts.length && pts[j]!.snow === pts[i]!.snow) j++; if (pts[i]!.snow && j - i > 5) for (let k = i; k < j; k++) pts[k]!.hide = true; i = j; }
      let part: typeof pts = [];
      const close = (join?: (typeof pts)[number]) => { if (join) part.push(join); if (part.length > 1) roads.push([+part[0]!.bridge, width, ...simple(part.map((q) => q.p), 0.25).flat().map(round)]); part = join ? [join] : []; };
      for (const q of pts) { if (q.hide) { close(); continue; } if (part.length && part[0]!.bridge !== q.bridge) close({ ...q }); if (part.length && part.length === 1) part[0]!.bridge = q.bridge; part.push(q); }
      close();
    }
  }

  // One picture with four layers on the grid of build-detail.ts. Steps from the left neighbour pack best.
  const text = new TextEncoder().encode(JSON.stringify({ sources: [`Overture Maps ${release}: OpenStreetMap contributors (ODbL), Microsoft (ODbL)`, 'IGN LiDAR HD (Licence Ouverte 2.0)'], houses, roads }));
  const out = new Uint8Array(4 + text.length + 4 * n); new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4);
  [piste, paved, rock, groomed].forEach((layer, l) => { for (let j = 0, o = 0; j < h; j++) for (let i = 0, was = 0; i < w; i++, o++) { const v = l < 2 ? Math.round(128 + layer[o]! * 4) : layer[o]!; out[4 + text.length + l * n + o] = v - was; was = v; } });
  const file = gzipSync(out, { level: 9 }); await writeFile(`data/terrain/${r.id}.scene.gz`, file);
  console.log(`${r.id}: ${houses.length} buildings (${measured} with a measured height, ${houses.filter((x) => x[0]).length} gables), ${roads.length} roads, piste width known for ${Math.round((100 * shown) / (shown + guessed || 1))}%, ${Math.round(file.length / 1024)} KB (text ${Math.round(gzipSync(text).length / 1024)})`);
}
