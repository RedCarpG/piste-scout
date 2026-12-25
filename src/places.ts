// The places of a resort where lifts and pistes meet, and what leads to each and away from it.
// Worked out from the map alone; whether something is open today is told by the report.
import type { Part } from './route.ts';
import type { Difficulty, LonLat, Resort, TerrainFile, TerrainLift, TerrainPiste } from './types.ts';

/** One lift or piste at a place. `parts`: what is ridden of it, in metres from the first point of each line. */
export interface Link {
  /** The line that touches the place. */
  id: string; name: string; kind: 'lift' | 'run'; difficulty: Difficulty | null;
  /** A lift ridden down. */
  down: boolean;
  /** Heights where the ride starts and ends. */
  fromM: number; toM: number;
  parts: Part[];
}
export interface Place {
  id: string; at: LonLat; heightM: number;
  /** The lift station here, the longest lift first; null where only pistes meet. */
  station: { lift: string; end: 'low' | 'high' } | null;
  arrive: Link[]; leave: Link[];
}

/** Provisional, like the limits in route.ts: how far apart, in metres, stations and the ends of pistes are still one place, and how much higher or lower. */
const STATIONS_M = 80, END_M = 100, CLIMB_M = 25;
/** A piste passes a place when it comes this close, and goes on where another part of the same piste starts this close. */
const PASS_M = 50, NEXT_M = 60;

export const ridesDown = (l: TerrainLift): boolean => /gondola|cable|funicular|railway/.test(l.type ?? '') && !l.oneWay;

type Spot = readonly [x: number, y: number, h: number];
interface End { spot: Spot; at: LonLat; line: TerrainLift | TerrainPiste; lift: boolean; first: boolean }
interface Group { ends: End[]; spot: Spot }

const done = new WeakMap<TerrainFile, Place[]>();
/** The same for every report, so it is worked out once for each map. */
export function places(r: Pick<Resort, 'lat'>, terrain: TerrainFile): Place[] {
  if (!done.has(terrain)) done.set(terrain, find(r, terrain));
  return done.get(terrain)!;
}
function find(r: Pick<Resort, 'lat'>, terrain: TerrainFile): Place[] {
  const kx = 111_320 * Math.cos((r.lat * Math.PI) / 180), flat = ([lon, lat]: LonLat) => [lon * kx, lat * 110_574] as const;
  const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const height = (p: TerrainPiste, t: number) => { const q = t * (p.profile.length - 1), i = Math.min(p.profile.length - 2, Math.floor(q)); return p.profile[i]! + (p.profile[i + 1]! - p.profile[i]!) * (q - i); };
  const ends = (line: TerrainLift | TerrainPiste, lift: boolean, a: number, b: number): End[] => [true, false].map((first) => { const at = line.line.at(first ? 0 : -1)!; return { spot: [...flat(at), first ? a : b] as const, at, line, lift, first }; });

  // Stations of long lifts come first, then the ends of pistes gather around them; what is left over meets by itself.
  const groups: Group[] = [], home = new Map<string, Group>(), key = (e: End) => `${e.line.id}:${e.first ? 0 : 1}`;
  for (const e of [...terrain.lifts.toSorted((a, b) => b.lengthM - a.lengthM).flatMap((l) => ends(l, true, l.bottomM, l.topM)), ...terrain.pistes.flatMap((p) => ends(p, false, p.profile[0]!, p.profile.at(-1)!))]) {
    const near = groups.map((g) => ({ g, d: far(g.spot, e.spot) })).filter(({ g, d }) => d <= (e.lift ? STATIONS_M : END_M) && Math.abs(g.spot[2] - e.spot[2]) <= CLIMB_M && !(e.lift && g.ends.some((x) => x.line === e.line))).sort((a, b) => a.d - b.d)[0]?.g;
    const group = near ?? { ends: [], spot: e.spot };
    if (!near) groups.push(group);
    group.ends.push(e); home.set(key(e), group);
  }

  /** The other lines of the same piste that go on from `line`, or that lead to it. */
  const same = (line: TerrainPiste, before: boolean) => {
    const seen = new Set([line]), todo = [line];
    for (let p = todo.pop(); p && line.name; p = todo.pop()) for (const q of terrain.pistes) {
      if (seen.has(q) || q.name !== line.name || q.difficulty !== line.difficulty) continue;
      const [a, b] = before ? [q, p] : [p, q];
      if (Math.hypot(...flat(a.line.at(-1)!).map((v, i) => v - flat(b.line[0]!)[i]!)) <= NEXT_M) { seen.add(q); todo.push(q); }
    }
    return [...seen].slice(1);
  };
  const lift = (l: TerrainLift, down: boolean): Link => ({ id: l.id, name: l.name, kind: 'lift', difficulty: null, down, fromM: down ? l.topM : l.bottomM, toM: down ? l.bottomM : l.topM, parts: [{ id: l.id, from: down ? l.lengthM : 0, to: down ? 0 : l.lengthM }] });
  /** A piste as far as the place, or from it on; `d` metres from its top. */
  const run = (p: TerrainPiste, d: number, arrives: boolean): Link => {
    const more = same(p, arrives), here = Math.round(height(p, d / p.lengthM)), all = [p, ...more];
    return { id: p.id, name: p.name, kind: 'run', difficulty: p.difficulty, down: true, fromM: arrives ? Math.max(...all.map((x) => Math.round(x.profile[0]!))) : here, toM: arrives ? here : Math.min(...all.map((x) => Math.round(x.profile.at(-1)!))),
      parts: [{ id: p.id, from: arrives ? 0 : d, to: arrives ? d : p.lengthM }, ...more.map((x) => ({ id: x.id, from: 0, to: x.lengthM }))] };
  };
  const lines = new Map(terrain.pistes.map((p) => [p, p.line.map(flat)])), room = PASS_M + END_M;
  const boxes = new Map([...lines].map(([p, c]) => { const x = c.map((q) => q[0]), y = c.map((q) => q[1]); return [p, [Math.min(...x) - room, Math.min(...y) - room, Math.max(...x) + room, Math.max(...y) + room] as const]; }));
  /** Where a piste passes a place, in metres from its top, or null. */
  const passes = (p: TerrainPiste, g: Group): number | null => {
    const c = lines.get(p)!, [x0, y0, x1, y1] = boxes.get(p)!;
    if (g.spot[0] < x0 || g.spot[0] > x1 || g.spot[1] < y0 || g.spot[1] > y1) return null;
    let best = PASS_M, found: number | null = null, total = 0;
    const steps = c.slice(1).map((b, i) => { const a = c[i]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), start = total; total += long; return { a, b, long, start }; });
    for (const { a, b, long, start } of steps) for (const spot of [g.spot, ...g.ends.map((e) => e.spot)]) {
      const t = Math.min(1, Math.max(0, ((spot[0] - a[0]) * (b[0] - a[0]) + (spot[1] - a[1]) * (b[1] - a[1])) / (long ** 2 || 1))), d = Math.hypot(a[0] + (b[0] - a[0]) * t - spot[0], a[1] + (b[1] - a[1]) * t - spot[1]), way = (start + long * t) / total;
      if (d < best && Math.abs(height(p, way) - spot[2]) <= CLIMB_M) { best = d; found = way * p.lengthM; }
    }
    return found;
  };
  /** One entry for a piste that several lines of the map bring here. */
  const tidy = (links: Link[]) => [...Map.groupBy(links, (l) => (l.kind === 'run' && l.name ? `${l.name} ${l.difficulty}` : `${l.id} ${l.down}`)).values()].map((all) => ({
    ...all[0]!, fromM: Math.max(...all.map((l) => l.fromM)), toM: Math.min(...all.map((l) => l.toM)), parts: [...new Map(all.flatMap((l) => l.parts).toSorted((a, b) => Math.abs(a.to - a.from) - Math.abs(b.to - b.from)).map((p) => [p.id, p])).values()],
  })).sort((a, b) => +(a.kind === 'run') - +(b.kind === 'run') || Math.abs(b.toM - b.fromM) - Math.abs(a.toM - a.fromM));

  return groups.flatMap((g): Place[] => {
    const arrive: Link[] = [], leave: Link[] = [], stations = g.ends.filter((e) => e.lift);
    for (const { line } of stations.filter((e) => e.first)) { leave.push(lift(line as TerrainLift, false)); if (ridesDown(line as TerrainLift)) arrive.push(lift(line as TerrainLift, true)); }
    for (const { line } of stations.filter((e) => !e.first)) { arrive.push(lift(line as TerrainLift, false)); if (ridesDown(line as TerrainLift)) leave.push(lift(line as TerrainLift, true)); }
    for (const p of terrain.pistes) {
      const starts = home.get(`${p.id}:0`) === g, stops = home.get(`${p.id}:1`) === g;
      if (starts) leave.push(run(p, 0, false));
      if (stops) arrive.push(run(p, p.lengthM, true));
      const d = starts || stops ? null : passes(p, g);
      // Close to one of its ends it does not pass, it starts or stops at the place next to this one.
      if (d !== null && d > PASS_M) arrive.push(run(p, d, true));
      if (d !== null && d < p.lengthM - PASS_M) leave.push(run(p, d, false));
    }
    const main = stations[0], here = main ?? g.ends[0]!;
    if (!main && new Set([...arrive, ...leave].map((l) => l.name || l.id)).size < 2) return [];
    return [{ id: key(here), at: here.at, heightM: Math.round(here.spot[2]), station: main ? { lift: main.line.id, end: main.first ? 'low' : 'high' } : null, arrive: tidy(arrive), leave: tidy(leave) }];
  });
}

/** What leads to an entrance and away from it: everything at the bottom stations of its lifts. */
export function placeOfLifts(all: Place[], lifts: TerrainLift[]): Pick<Place, 'arrive' | 'leave'> & { ids: string[] } {
  const here = all.filter((p) => p.leave.some((l) => l.kind === 'lift' && !l.down && lifts.some((x) => x.id === l.id)));
  const once = (links: Link[]) => [...new Map(links.map((l) => [`${l.id} ${l.kind === 'lift' && l.down}`, l])).values()].sort((a, b) => +(a.kind === 'run') - +(b.kind === 'run') || Math.abs(b.toM - b.fromM) - Math.abs(a.toM - a.fromM));
  return { ids: here.map((p) => p.id), arrive: once(here.flatMap((p) => p.arrive)), leave: once(here.flatMap((p) => p.leave)) };
}
