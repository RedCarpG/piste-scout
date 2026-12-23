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
type Metrics = Pick<TerrainPiste, 'lengthM' | 'dropM' | 'avgPct' | 'maxPct' | 'flatM' | 'aspect'>;

/** Slope figures from points STEP_M apart and their heights. Works whichever end the line starts from. */
export function measure(xy: [number, number][], heights: number[]): Metrics | null {
  if (xy.length < 11 || heights.some((z) => !Number.isFinite(z))) return null;
  if (heights[0]! < heights.at(-1)!) { xy = xy.toReversed(); heights = heights.toReversed(); }
  // Seven-point average: 2 m terrain has bumps that are not there on a groomed piste.
  const z = heights.map((_, i) => {
    const part = heights.slice(Math.max(0, i - 3), i + 4);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });
  const grade = z.slice(1).map((v, i) => ((z[i]! - v) / STEP_M) * 100);
  let flat = 0, run = 0, steep = 0;
  grade.forEach((g, i) => {
    run = g < FLAT_PCT ? run + STEP_M : 0;
    flat = Math.max(flat, run);
    if (i >= 9) steep = Math.max(steep, (z[i - 9]! - z[i + 1]!) / (10 * STEP_M) * 100);
  });
  const a = xy[0]!, b = xy.at(-1)!, lengthM = (xy.length - 1) * STEP_M, dropM = heights[0]! - heights.at(-1)!;
  const bearing = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
  return {
    lengthM, dropM: Math.round(dropM), avgPct: Math.round((dropM / lengthM) * 100), maxPct: Math.round(steep), flatM: flat,
    aspect: NAMES[Math.round(((bearing + 360) % 360) / 45) % 8]!,
  };
}
