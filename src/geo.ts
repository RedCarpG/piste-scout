import type { TerrainPiste } from './types.ts';

/** WGS84 lon/lat to Lambert-93 (EPSG:2154), the grid of the French elevation data. */
export function toLambert93(lon: number, lat: number): [number, number] {
  const e = 0.0818191910428158, rad = Math.PI / 180;
  const n = 0.725607765053267, C = 11754255.4261, xs = 700000, ys = 12655612.0499;
  const phi = lat * rad, s = e * Math.sin(phi);
  const L = Math.log(Math.tan(Math.PI / 4 + phi / 2) * ((1 - s) / (1 + s)) ** (e / 2));
  const R = C * Math.exp(-n * L), g = n * (lon - 3) * rad;
  return [xs + R * Math.sin(g), ys - R * Math.cos(g)];
}

export const STEP_M = 5;
/** Below this gradient a stretch counts as flat. Provisional, see fit.ts. */
export const FLAT_PCT = 5;

/** Points every STEP_M metres along a line. */
export function resample(xy: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  let next = 0, done = 0;
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1]!, b = xy[i]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next < done + len; next += STEP_M) {
      const t = (next - done) / len;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    done += len;
  }
  return out;
}

const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
type Metrics = Omit<TerrainPiste, 'id' | 'name' | 'difficulty' | 'line' | 'profile'>;

/** Slope figures from points STEP_M apart and their heights. `reversed`: the line was given bottom first. */
export function measure(xy: [number, number][], heights: number[]): (Metrics & { reversed: boolean }) | null {
  if (xy.length < 11 || heights.some((z) => !Number.isFinite(z))) return null;
  const reversed = heights[0]! < heights.at(-1)!;
  if (reversed) { xy = xy.toReversed(); heights = heights.toReversed(); }
  // Seven-point average: 2 m terrain has bumps that are not there on a groomed piste.
  const z = heights.map((_, i) => {
    const part = heights.slice(Math.max(0, i - 3), i + 4);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });
  let flat = 0, flatEnd = 0, run = 0, steep = -Infinity, steepEnd = 0;
  for (let i = 1; i < z.length; i++) {
    run = ((z[i - 1]! - z[i]!) / STEP_M) * 100 < FLAT_PCT ? run + 1 : 0;
    if (run > flat) { flat = run; flatEnd = i; }
    if (i < 10) continue;
    const pct = ((z[i - 10]! - z[i]!) / (10 * STEP_M)) * 100;
    if (pct > steep) { steep = pct; steepEnd = i; }
  }
  const a = xy[0]!, b = xy.at(-1)!, lengthM = (xy.length - 1) * STEP_M, dropM = heights[0]! - heights.at(-1)!;
  const bearing = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
  return {
    reversed, lengthM, dropM: Math.round(dropM), avgPct: Math.round((dropM / lengthM) * 100), maxPct: Math.round(steep), flatM: flat * STEP_M,
    aspect: NAMES[Math.round(((bearing + 360) % 360) / 45) % 8]!,
    flatAt: flat ? [(flatEnd - flat) * STEP_M, flatEnd * STEP_M] : null,
    steepAt: [(steepEnd - 10) * STEP_M, steepEnd * STEP_M],
  };
}
