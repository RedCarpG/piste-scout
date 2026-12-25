import type { LonLat, TerrainLift } from '../src/types.ts';

const near = (a: LonLat, b: LonLat) => Math.hypot((a[0] - b[0]) * 78_000, (a[1] - b[1]) * 111_000) < 30;

/** Lifts as people ride them. The map has some twice, some only planned, some as a loop that leads nowhere, some in pieces one above the other, and the passing loops of funiculars as lifts of their own. */
export function ridden(all: TerrainLift[]): TerrainLift[] {
  const out: TerrainLift[] = [];
  for (const l of all.filter((x) => !/^\(project\)/i.test(x.name) && `${x.line[0]}` !== `${x.line.at(-1)}`)) {
    const same = l.name ? out.filter((x) => x.name === l.name && x.type === l.type) : [];
    if (out.some((x) => x.name === l.name && x.type === l.type && `${x.line[0]} ${x.line.at(-1)}` === `${l.line[0]} ${l.line.at(-1)}`)) continue;
    const below = same.find((x) => near(x.line.at(-1)!, l.line[0]!)), above = same.find((x) => near(l.line.at(-1)!, x.line[0]!)), other = below ?? above;
    if (!other || l.type !== 'funicular') { out.push(l); continue; }
    const [low, high] = below ? [below, l] : [l, above!];
    out[out.indexOf(other)] = { ...low, topM: high.topM, lengthM: low.lengthM + high.lengthM, seconds: low.seconds && high.seconds ? low.seconds + high.seconds : null, line: [...low.line, ...high.line.slice(1)] };
  }
  return out.filter((l) => l.type !== 'funicular' || !out.some((x) => x.name === l.name && x.type === l.type && x.lengthM > l.lengthM * 5));
}
