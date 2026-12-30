// The way from one place in a resort to another: down pistes and up lifts, over what runs today.
import { LIMITS } from './fit.ts';
import type { Rider } from './fit.ts';
import { coloured, matchLifts, matchPistes } from './match.ts';
import type { Difficulty, OpenState, Resort, Snapshot, TerrainFile, TerrainLift, TerrainPiste } from './types.ts';

/** `entrance:<index>`, `lift:<id>` (its top) or `run:<id>` (ridden from top to bottom). */
export type Stop = string;
/** Part of a line on the map, in metres from its first point. `from` > `to`: a lift ridden down. */
export interface Part { id: string; from: number; to: number }
export type Step = {
  id: string; name: string; fromM: number; toM: number; lengthM: number; parts: Part[];
  /** Nobody reports whether it is open. Never set when the resort has no report at all. */
  unknown: boolean;
  /** Metres to walk before it, when that is worth knowing. */
  walkM: number | null;
} & ({ kind: 'lift'; type: string | null; down: boolean } | { kind: 'run'; difficulty: Difficulty | null; flatM: number | null; steepPct: number | null });
export type Route =
  | { ok: true; steps: Step[]; minutes: number; downM: number; lengthM: number }
  /** `leg`: which stretch has no way. `closed`: what would have to open; empty when the map has no way at all. */
  | { ok: false; leg: number; closed: string[] };

/** Rough figures for choosing between ways and for the time shown. Queues and rests are not in them. */
const GAP_M = 40, JOIN_M = 50, STATION_M = 150, BOARD_S = 180;
/** Heights of pistes and stations come from different surveys. */
const CLIMB_M = 12;
const RIDE = { beginner: 3, intermediate: 6, advanced: 9, any: 6 };
const speed = (type: string | null) => (type === 'railway' ? 4 : /gondola|cable|funicular/.test(type ?? '') ? 5.5 : /chair/.test(type ?? '') ? 2.8 : /carpet/.test(type ?? '') ? 0.7 : 2.8);
/** Pulled up standing, which is hard work on a snowboard: worth this many seconds of another way. */
const DRAG_S = 600;
const isDrag = (type: string | null) => /platter|drag|t-bar|j-bar|rope/.test(type ?? '');
const twoWay = (l: TerrainLift) => /gondola|cable|funicular|railway/.test(l.type ?? '') && !l.oneWay;
const isOpen = (s: OpenState | undefined) => s === 'open' || s === 'scheduled';

interface Node { x: number; y: number; h: number; at: number; run?: TerrainPiste; lift?: TerrainLift; role?: 'board' | 'leave'; end?: 'low' | 'high' }
interface Edge { to: number; time: number; cost: number }

function graph(r: Resort, s: Snapshot, terrain: TerrainFile, rider: Rider, ignoreClosed: boolean) {
  const reported = s.detail.ok, runState = new Map<string, { state: OpenState; rough: boolean }>(), liftState = new Map<string, OpenState>();
  if (s.detail.ok) {
    for (const m of matchPistes(s.detail.data.pistes, terrain.pistes, r)) for (const t of m.terrain) if (!isOpen(runState.get(t.id)?.state)) runState.set(t.id, { state: m.status.state, rough: m.status.grooming === 'none' });
    for (const m of matchLifts(s.detail.data.lifts, terrain.lifts, r)) if (m.terrain) liftState.set(m.terrain.id, m.status.state);
  }
  const known = (state: OpenState | undefined) => state !== undefined && state !== 'unknown';
  const closed = (id: string) => { const state = runState.get(id)?.state ?? liftState.get(id); return known(state) && !isOpen(state); };
  const unknown = (id: string) => reported && !known(runState.get(id)?.state ?? liftState.get(id));

  const kx = 111_320 * Math.cos((r.lat * Math.PI) / 180), ky = 110_574;
  const nodes: Node[] = [], edges: Edge[][] = [], first = new Map<string, number>(), last = new Map<string, number>(), arrive = new Map<string, number>();
  const add = (n: Node) => { nodes.push(n); edges.push([]); return nodes.length - 1; };
  const link = (a: number, b: number, time: number, extra = 0, weight = 1) => edges[a]!.push({ to: b, time, cost: time * weight + extra });

  for (const run of (s.detail.ok ? coloured(s.detail.data.pistes, terrain, r) : terrain).pistes) {
    if (closed(run.id) && !ignoreClosed) continue;
    const p = run.line.map(([lon, lat]) => [lon * kx, lat * ky] as const), along = [0];
    for (let i = 1; i < p.length; i++) along.push(along[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
    const count = Math.max(1, Math.round(run.lengthM / GAP_M)), total = along.at(-1)!, step = run.lengthM / count;
    const max = LIMITS.maxPct[rider.level], flat = rider.discipline === 'snowboard' && run.flatM >= LIMITS.flatM ? run.flatAt : null;
    const over = (part: readonly [number, number] | null, a: number, b: number) => (part ? Math.max(0, Math.min(part[1], b) - Math.max(part[0], a)) : 0);
    for (let k = 0, i = 1, before = -1; k <= count; k++) {
      const d = (total * k) / count;
      while (i < p.length - 1 && along[i]! < d) i++;
      const t = (d - along[i - 1]!) / (along[i]! - along[i - 1]! || 1), a = p[i - 1]!, b = p[i]!;
      const q = (k / count) * (run.profile.length - 1), j = Math.min(run.profile.length - 2, Math.floor(q));
      const h = run.profile[j]! + (run.profile[j + 1]! - run.profile[j]!) * (q - j);
      const n = add({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h, at: k === count ? run.lengthM : k * step, run });
      if (!k) first.set(run.id, n);
      else {
        const from = (k - 1) * step, walk = over(flat, from, k * step), steep = run.maxPct > max ? over(run.steepAt, from, k * step) : 0;
        // Walking a flat or meeting a slope that is too steep is worth a long way round.
        link(before, n, (step - walk) / RIDE[rider.level] + walk, walk * 4 + steep * 40 + (unknown(run.id) ? step / 4 : 0) + (rider.level === 'beginner' && (run.difficulty === 'red' || run.difficulty === 'black') ? step * 3 : 0) + (closed(run.id) ? step * 10 : 0),
          rider.level === 'beginner' && runState.get(run.id)?.rough ? 4 : 1);
      }
      last.set(run.id, before = n);
    }
  }
  for (const lift of terrain.lifts) {
    const at = (i: number) => ({ x: lift.line.at(i)![0] * kx, y: lift.line.at(i)![1] * ky });
    const length = lift.lengthM, time = lift.seconds ?? length / speed(lift.type);
    const extra = (rider.discipline === 'snowboard' && isDrag(lift.type) ? DRAG_S : 0) + (unknown(lift.id) ? 240 : 0) + (closed(lift.id) ? 5000 : 0);
    const make = (end: 'low' | 'high', role: 'board' | 'leave') => add({ ...at(end === 'low' ? 0 : -1), h: end === 'low' ? lift.bottomM : lift.topM, at: end === 'low' ? 0 : length, lift, role, end });
    const low = make('low', 'board'), high = make('high', 'leave');
    first.set(lift.id, low); last.set(lift.id, high);
    if (closed(lift.id) && !ignoreClosed) continue; // its stations are still places to ride to
    link(low, high, time + BOARD_S, extra);
    if (twoWay(lift)) { const out = make('low', 'leave'); arrive.set(lift.id, out); link(make('high', 'board'), out, time + BOARD_S, extra + 900); }
  }

  // Joins: anywhere two lines come close enough to change over without climbing.
  const cell = new Map<string, number[]>(), key = (x: number, y: number) => `${Math.floor(x / STATION_M)},${Math.floor(y / STATION_M)}`;
  nodes.forEach((n, i) => { const k = key(n.x, n.y); cell.get(k)?.push(i) ?? cell.set(k, [i]); });
  nodes.forEach((a, i) => {
    if (a.role === 'board') return;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of cell.get(key(a.x + u * STATION_M, a.y + v * STATION_M)) ?? []) {
      const b = nodes[j]!;
      if (b.role === 'leave' || (a.run ? a.run === b.run : a.lift === b.lift)) continue;
      const far = Math.hypot(a.x - b.x, a.y - b.y);
      // Halfway down a piste only one that touches it; from its end or a station also a short walk.
      if (far > (a.run && b.run && a.at < a.run.lengthM ? JOIN_M : STATION_M) || b.h > a.h + CLIMB_M) continue;
      if (far > JOIN_M && a.h - b.h > CLIMB_M + far * 0.08) continue; // a walk, not a slope beside the pistes
      link(i, j, far, far * 4 + (b.run ? 40 : 0));
    }
  });
  return { nodes, edges, first, last, arrive, closed, unknown };
}
type Graph = ReturnType<typeof graph>;

/** Cheapest way from any of `starts` to any of `goals`, as nodes. */
function search({ nodes, edges }: Graph, starts: number[], goals: Set<number>): { path: number[]; time: number } | null {
  const cost = new Float64Array(nodes.length).fill(Infinity), time = new Float64Array(nodes.length), from = new Int32Array(nodes.length).fill(-1), heap: [number, number][] = [];
  const push = (c: number, n: number) => {
    let i = heap.push([c, n]) - 1;
    for (let up; i && heap[up = (i - 1) >> 1]![0] > heap[i]![0]; i = up) [heap[i], heap[up]] = [heap[up]!, heap[i]!];
  };
  const pop = () => {
    const top = heap[0]!, end = heap.pop()!;
    if (heap.length) {
      heap[0] = end;
      for (let i = 0; ;) {
        let c = 2 * i + 1;
        if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
        if (c >= heap.length || heap[c]![0] >= heap[i]![0]) break;
        [heap[i], heap[c]] = [heap[c]!, heap[i]!]; i = c;
      }
    }
    return top;
  };
  for (const n of starts) { cost[n] = 0; push(0, n); }
  while (heap.length) {
    const [c, n] = pop();
    if (c > cost[n]!) continue;
    if (goals.has(n)) { const path = [n]; while (from[path[0]!]! >= 0) path.unshift(from[path[0]!]!); return { path, time: time[n]! }; }
    for (const e of edges[n]!) if (c + e.cost < cost[e.to]!) { cost[e.to] = c + e.cost; time[e.to] = time[n]! + e.time; from[e.to] = n; push(c + e.cost, e.to); }
  }
  return null;
}

/** Which lifts an entrance leads to. */
export const entranceLifts = (r: Resort, terrain: TerrainFile, index: number): TerrainLift[] =>
  r.entrances[index]?.lifts.flatMap((name) => terrain.lifts.filter((l) => l.name === name)) ?? [];

function steps(g: Graph, path: number[], rider: Rider): Step[] {
  const out: Step[] = [];
  let walk = 0;
  for (let i = 1; i < path.length; i++) {
    const a = g.nodes[path[i - 1]!]!, b = g.nodes[path[i]!]!, line = b.run ?? b.lift!;
    if ((a.run ?? a.lift) !== line) { walk = Math.round(Math.hypot(a.x - b.x, a.y - b.y)); continue; }
    const old = out.at(-1), part = old?.parts.at(-1), base = { id: line.id, name: line.name, fromM: Math.round(a.h), toM: Math.round(b.h), lengthM: Math.abs(b.at - a.at), unknown: g.unknown(line.id), walkM: walk >= 80 ? walk : null };
    walk = 0;
    if (b.lift) { out.push({ ...base, kind: 'lift', type: b.lift.type, down: a.end === 'high', parts: [{ id: line.id, from: a.at, to: b.at }] }); continue; }
    // One piste is often several lines on the map.
    if (old?.kind === 'run' && part && (part.id === line.id || (line.name && old.name === line.name && old.difficulty === b.run!.difficulty))) {
      old.toM = base.toM; old.lengthM += base.lengthM; old.unknown ||= base.unknown;
      if (part.id === line.id) part.to = b.at; else old.parts.push({ id: line.id, from: a.at, to: b.at });
    } else out.push({ ...base, kind: 'run', difficulty: b.run!.difficulty, flatM: null, steepPct: null, parts: [{ id: line.id, from: a.at, to: b.at }] });
  }
  const runs = new Map(g.nodes.flatMap((n) => (n.run ? [[n.run.id, n.run] as const] : [])));
  for (const s of out) if (s.kind === 'run') for (const p of s.parts) {
    const run = runs.get(p.id)!, inside = (q: readonly [number, number] | null) => (q ? Math.min(q[1], p.to) - Math.max(q[0], p.from) : 0);
    const flat = inside(run.flatAt);
    if (rider.discipline === 'snowboard' && flat >= LIMITS.flatM) s.flatM = Math.max(s.flatM ?? 0, Math.round(flat));
    if (run.maxPct > LIMITS.maxPct[rider.level] && inside(run.steepAt) >= 25) s.steepPct = Math.max(s.steepPct ?? 0, run.maxPct);
  }
  return out;
}

export function planRoute(r: Resort, s: Snapshot, terrain: TerrainFile, rider: Rider, stops: Stop[]): Route {
  const plan = (ignoreClosed: boolean): { path: number[][]; time: number; g: Graph } | { leg: number } => {
    const g = graph(r, s, terrain, rider, ignoreClosed), paths: number[][] = [];
    const is = (ids: (number | undefined)[]) => ids.filter((n) => n !== undefined);
    /** Where a stop is reached, and where the way goes on from it. */
    const place = (stop: Stop): { reach: number[]; leave: number[]; ride?: string } => {
      const [kind, id = ''] = stop.split(/:(.*)/s);
      if (kind === 'entrance') { const ids = entranceLifts(r, terrain, +id).map((l) => l.id), leave = is(ids.map((x) => g.first.get(x))); return { reach: [...leave, ...is(ids.map((x) => g.arrive.get(x)))], leave }; }
      if (kind === 'run') return { reach: is([g.first.get(id)]), leave: is([g.last.get(id)]), ride: id };
      const n = is([g.last.get(id)]);
      return { reach: n, leave: n };
    };
    let time = 0, here = place(stops[0]!);
    const ride = (id: string) => {
      const path: number[] = [];
      for (let n = g.first.get(id)!; n <= g.last.get(id)!; n++) { path.push(n); if (path.length > 1) time += g.edges[n - 1]![0]!.time; }
      paths.push(path);
    };
    if (!here.reach.length) return { leg: 0 };
    if (here.ride) ride(here.ride);
    for (let i = 1; i < stops.length; i++) {
      const next = place(stops[i]!), found = next.reach.length ? search(g, here.leave, new Set(next.reach)) : null;
      if (!found) return { leg: i - 1 };
      paths.push(found.path); time += found.time;
      if (next.ride) ride(next.ride);
      here = next;
    }
    return { path: paths, time, g };
  };
  const p = plan(false);
  if ('leg' in p) {
    const open = plan(true);
    return { ok: false, leg: p.leg, closed: 'leg' in open ? [] : [...new Set(open.path.flatMap((x) => steps(open.g, x, rider)).filter((x) => open.g.closed(x.id)).map((x) => x.name))].filter(Boolean) };
  }
  const list = p.path.flatMap((x) => steps(p.g, x, rider)).reduce<Step[]>((all, x) => {
    const old = all.at(-1);
    if (x.kind === 'run' && old?.kind === 'run' && old.name === x.name && old.difficulty === x.difficulty) {
      const part = old.parts.at(-1)!, more = x.parts[0]!;
      if (part.id === more.id && part.to === more.from) { part.to = more.to; old.parts.push(...x.parts.slice(1)); } else old.parts.push(...x.parts);
      Object.assign(old, { toM: x.toM, lengthM: old.lengthM + x.lengthM, unknown: old.unknown || x.unknown, flatM: Math.max(old.flatM ?? 0, x.flatM ?? 0) || null, steepPct: Math.max(old.steepPct ?? 0, x.steepPct ?? 0) || null });
    } else all.push(x);
    return all;
  }, []);
  const down = list.filter((x) => x.kind === 'run');
  return { ok: true, steps: list.map((x) => ({ ...x, lengthM: Math.round(x.lengthM) })), minutes: Math.round(p.time / 60), downM: down.reduce((a, x) => a + Math.max(0, x.fromM - x.toM), 0), lengthM: Math.round(down.reduce((a, x) => a + x.lengthM, 0)) };
}
