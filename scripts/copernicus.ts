// Copernicus 30 m heights, read a one-degree square at a time into .cache/. Shared by the builders of the relief and of the backdrop.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

/** Copernicus 30 m heights cover what the French model leaves out, such as the Italian side of a ridge. */
export async function square(lat: number, lon: number): Promise<Float32Array> {
  const name = `Copernicus_DSM_COG_10_N${String(lat).padStart(2, '0')}_00_E${String(lon).padStart(3, '0')}_00_DEM`, file = `.cache/${name}.tif`;
  if (!existsSync(file)) {
    await mkdir('.cache', { recursive: true });
    const res = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`);
    if (res.status === 404) return new Float32Array(3600 * 3600); // nothing but sea
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  const { data, info } = await sharp(file).extractChannel(0).raw({ depth: 'float' }).toBuffer({ resolveWithObject: true });
  if (info.width !== 3600 || info.height !== 3600) throw new Error(`${name}: unexpected size ${info.width} x ${info.height}`);
  const all = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
  return info.channels === 1 ? all : all.filter((_, i) => i % info.channels === 0);
}
const squares = new Map<string, Promise<Float32Array>>();
/** Heights at lons[i], lats[j]. */
export async function world(lons: number[], lats: number[]) {
  const need = new Map<string, Float32Array>();
  for (const lat of new Set([Math.min(...lats), Math.max(...lats)].map(Math.floor))) for (const lon of new Set([Math.min(...lons), Math.max(...lons)].map(Math.floor))) {
    const key = `${lat},${lon}`;
    if (!squares.has(key)) squares.set(key, square(lat, lon));
    need.set(key, await squares.get(key)!);
  }
  const at = (lon: number, lat: number) => {
    const z = need.get(`${Math.floor(lat)},${Math.floor(lon)}`)!;
    const x = Math.min(3598.999, (lon - Math.floor(lon)) * 3600), y = Math.min(3598.999, (Math.floor(lat) + 1 - lat) * 3600), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * 3600 + i;
    return (z[k]! * (1 - u) + z[k + 1]! * u) * (1 - v) + (z[k + 3600]! * (1 - u) + z[k + 3601]! * u) * v;
  };
  return (i: number, j: number) => at(lons[i]!, lats[j]!);
}
