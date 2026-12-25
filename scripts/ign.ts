const GROUND = 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93';
/** How far trees and buildings stand above the ground. */
export const CANOPY = 'IGNF_LIDAR-HD_MNH_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93';

/** Heights from the official French models, bare ground unless another layer is asked for, row by row from the north-west. Values below -100 are outside coverage. */
export async function grid(crs: string, bbox: number[], width: number, height: number, layer = GROUND): Promise<Float32Array> {
  const q = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', STYLES: 'normal', CRS: crs, FORMAT: 'image/x-bil;bits=32',
    LAYERS: layer, WIDTH: String(width), HEIGHT: String(height), BBOX: bbox.join(','),
  });
  for (let tries = 1; ; tries++) {
    try {
      const res = await fetch(`https://data.geopf.fr/wms-r/wms?${q}`, { signal: AbortSignal.timeout(60_000) });
      const buf = await res.arrayBuffer();
      if (res.ok && buf.byteLength === width * height * 4) return new Float32Array(buf);
      throw new Error(`terrain ${bbox.join(',')}: HTTP ${res.status}, ${buf.byteLength} bytes`);
    } catch (e) {
      if (tries === 5) throw e;
      await new Promise((r) => setTimeout(r, tries * 5000)); // too many requests at once are refused with 429
    }
  }
}

/**
 * Whether a height can be taken as it is, `other` being that of a coarser model. Beside the edge of the coverage the service mixes real heights
 * with its mark for "nothing here", which gives heights that are wrong but look possible: there only small differences pass. Elsewhere a needle
 * of rock may well stand far above what the coarser model knows of it.
 */
export function sound(g: Float32Array, width: number, height: number, i: number, j: number, other: number, close: number, far: number): boolean {
  const v = g[j * width + i]!, d = Math.abs(v - other);
  if (v <= 0 || d >= far) return false;
  if (d < close) return true;
  for (let b = Math.max(0, j - 3); b <= Math.min(height - 1, j + 3); b++) for (let a = Math.max(0, i - 3); a <= Math.min(width - 1, i + 3); a++) if (g[b * width + a]! <= 0) return false;
  return true;
}
