// Heights on the printed map: numbers on the contour lines, summits, and stations of lifts.
// Only finds where they may stand on the ground. mountain.js puts them into the picture and lets names and signs go first.
// Finding them takes a few tenths of a second for a large resort. numbersIn and summitsIn do the same work as numbers and summits in steps (`yield`),
// so that the page can do it a little with each picture and the picture is not held.

/** Runs work that is done in steps to its end at once. */
const atOnce = (job) => { let s; do s = job.next(); while (!s.done); return s.value; };

/** Metres between bold contour lines, and between those that are bolder still. */
export const BOLD = 100, MAIN = 500;
/** Spacing on the ground of the numbers seen from furthest away, in metres, halved for every step nearer. */
const WIDEST = 4800, STEPS = 6;

/** Metres from every point of the grid to the nearest of these paths, nearly. */
function* away(n, step, side, paths) {
  const d = new Float32Array(n * n).fill(1e6), slant = Math.SQRT2;
  for (const path of paths) for (const [x, , z] of path) { const i = Math.round((x + side / 2) / step), j = Math.round((z + side / 2) / step); if (i >= 0 && j >= 0 && i < n && j < n) d[j * n + i] = 0; }
  yield;
  for (let j = 1; j < n; j++) for (let i = 1; i < n - 1; i++) { const o = j * n + i; d[o] = Math.min(d[o], d[o - 1] + 1, d[o - n] + 1, d[o - n - 1] + slant, d[o - n + 1] + slant); }
  yield;
  for (let j = n - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const o = j * n + i; d[o] = Math.min(d[o], d[o + 1] + 1, d[o + n] + 1, d[o + n + 1] + slant, d[o + n - 1] + slant); }
  yield;
  return (x, z) => d[Math.round((z + side / 2) / step) * n + Math.round((x + side / 2) / step)] * step;
}

/**
 * Places for numbers on the contour lines: { x, z, along: [x, z] the way the line runs, metres, apart }. `apart` is how far they stand from each other; from further away only those far apart fit.
 * A number wants a stretch of line that is nearly straight, as long as the number is when it is seen from as far as it is meant for, and clear of pistes and lifts.
 * relief: { h, step, side }, n points a side; area: west, north, east and south of where they may stand; paths: pistes and lifts, lists of [x, y, z].
 */
export const numbers = (...all) => atOnce(numbersIn(...all));
/** numbers(), in steps. */
export function* numbersIn({ h, step, side, ground }, n, area, paths) {
  const clear = yield* away(n, step, side, paths), found = [], [west, north, east, south] = area;
  const from = (v) => Math.max(3, Math.ceil((v + side / 2) / step)), to = (v) => Math.min(n - 4, Math.floor((v + side / 2) / step));
  const slope = (x, z) => [(ground(x + step, z) - ground(x - step, z)) / (2 * step), (ground(x, z + step) - ground(x, z - step)) / (2 * step)];
  for (let j = from(north); j <= to(south); j += 2) { if (j % 32 < 2) yield; for (let i = from(west); i <= to(east); i++) {
    const o = j * n + i, a = h[o], b = h[o + 1], level = Math.max(Math.floor(a / BOLD), Math.floor(b / BOLD)) * BOLD;
    if (Math.floor(a / BOLD) === Math.floor(b / BOLD)) continue;
    const x = (i + (level - a) / (b - a)) * step - side / 2, z = j * step - side / 2, [sx, sz] = slope(x, z), steep = Math.hypot(sx, sz);
    // On flat ground a line wanders; on a cliff the lines run into each other.
    if (steep > 0.12 && steep < 1.1) found.push({ x, z, metres: level, along: [-sz / steep, sx / steep], steep });
  } }
  yield;
  // Which of many equal places is taken is chance, but always the same one.
  found.forEach((p, k) => { p.order = ((k * 7919) % 10007) / 10007 + (p.metres % MAIN ? 1 : 0); });
  found.sort((p, q) => p.order - q.order);
  yield;
  const out = [];
  for (let k = 0, apart = WIDEST; k < STEPS; k++, apart /= 2) {
    // Those that stand already, by squares, so that only neighbours are compared.
    const squares = new Map(), put = (p) => { const key = `${Math.floor(p.x / apart)}|${Math.floor(p.z / apart)}`; if (!squares.has(key)) squares.set(key, []); squares.get(key).push(p); };
    const crowded = ({ x, z, metres }) => { const i = Math.floor(x / apart), j = Math.floor(z / apart); for (let b = j - 2; b <= j + 2; b++) for (let a = i - 2; a <= i + 2; a++) if (squares.get(`${a}|${b}`)?.some((q) => Math.hypot(q.x - x, q.z - z) < apart * (q.metres === metres ? 1.5 : 1))) return true; return false; };
    out.forEach(put);
    let turn = 0;
    for (const p of found) {
      if (p.apart) continue;
      if (++turn % 1500 === 0) yield;
      const half = apart * 0.15, { x, z, along: [ax, az], metres, steep } = p;
      if (x - half < west || x + half > east || z - half < north || z + half > south) continue;
      if ([-1, -0.5, 0, 0.5, 1].some((t) => clear(x + ax * half * t, z + az * half * t) < 12 + apart * 0.05)) continue;
      if ([-1, 1].some((t) => Math.abs(ground(x + ax * half * t, z + az * half * t) - metres) > steep * half * 0.3) || crowded(p)) continue;
      p.apart = apart; out.push(p); put(p);
    }
  }
  return out;
}

/** Summits: { x, z, metres, apart }, `apart` being how far the next higher one is. `fine(x, z)`: the height as well as it is known. */
export const summits = (...all) => atOnce(summitsIn(...all));
/** summits(), in steps. */
export function* summitsIn({ h, step, side }, n, area, fine) {
  const [west, north, east, south] = area, reach = Math.round(300 / step), found = [];
  const from = (v) => Math.max(reach, Math.ceil((v + side / 2) / step)), to = (v) => Math.min(n - 1 - reach, Math.floor((v + side / 2) / step));
  for (let j = from(north); j <= to(south); j++) { if (j % 48 === 0) yield; for (let i = from(west); i <= to(east); i++) {
    const o = j * n + i, v = h[o];
    if (v < h[o - 1] || v < h[o + 1] || v < h[o - n] || v < h[o + n]) continue;
    // The highest for 300 m around, and with ground well below it on most sides: not a step in a ridge.
    let highest = true, below = 0;
    for (let b = -reach; b <= reach && highest; b++) for (let a = -reach; a <= reach; a++) { const other = h[o + b * n + a]; if (a * a + b * b <= reach * reach && (other > v || (other === v && (b < 0 || (b === 0 && a < 0))))) { highest = false; break; } }
    if (!highest) continue;
    for (let k = 0; k < 16; k++) { const t = (k * Math.PI) / 8; if (v - h[o + Math.round(Math.sin(t) * reach) * n + Math.round(Math.cos(t) * reach)] > 40) below++; }
    if (below < 11) continue;
    let best = { x: i * step - side / 2, z: j * step - side / 2, metres: v };
    const { x, z } = best;
    for (let b = -30; b <= 30; b += 3) for (let a = -30; a <= 30; a += 3) { const metres = fine(x + a, z + b); if (metres > best.metres) best = { x: x + a, z: z + b, metres }; }
    found.push({ ...best, metres: Math.round(best.metres) });
  } }
  found.sort((p, q) => q.metres - p.metres);
  found.forEach((p, k) => { p.apart = Math.min(1e5, ...found.slice(0, k).map((q) => Math.hypot(q.x - p.x, q.z - p.z))); });
  return found;
}

/** Stations of lifts, those of the longest climbs first, one where several stand together: { at: [x, y, z], metres, climb, top, ids }, `ids` being the lifts that meet there. lifts: { id, bottomM, topM, path }. */
export function stations(lifts) {
  const out = [];
  for (const { id, bottomM, topM, path } of [...lifts].sort((a, b) => b.topM - b.bottomM - (a.topM - a.bottomM))) {
    const ends = [path[0], path.at(-1)].sort((a, b) => a[1] - b[1]);
    for (const [at, metres, top] of [[ends[1], topM, true], [ends[0], bottomM, false]]) {
      if (!Number.isFinite(metres)) continue;
      const same = out.find((s) => Math.hypot(s.at[0] - at[0], s.at[2] - at[2]) < 120 && Math.abs(s.metres - metres) < 40);
      if (same) same.ids.push(id); else out.push({ at, metres, top, climb: topM - bottomM, ids: [id] });
    }
  }
  return out;
}
