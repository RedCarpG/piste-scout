// OpenStreetMap features (and buildings that Microsoft found on aerial pictures) from the open files of the Overture Maps Foundation.
// Only the parts of the files that touch the wanted boxes are downloaded.
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';

const BUCKET = 'https://overturemaps-us-west-2.s3.amazonaws.com/';
/** West, south, east, north in degrees. */
export type Box = [number, number, number, number];
export interface Geometry { type: string; coordinates: unknown }
export type Row = Record<string, unknown> & { geometry: Geometry; bbox: { xmin: number; xmax: number; ymin: number; ymax: number } };

const list = async (query: string): Promise<string> => {
  const res = await fetch(`${BUCKET}?list-type=2&${query}`);
  if (!res.ok) throw new Error(`Overture: HTTP ${res.status}`);
  return res.text();
};
/** The newest release, such as 2026-12-16.0. */
export async function newest(): Promise<string> {
  const all = [...(await list('delimiter=/&prefix=release/')).matchAll(/<Prefix>release\/([^/<]+)\/<\/Prefix>/g)].map((m) => m[1]!).sort();
  const last = all.at(-1);
  if (!last) throw new Error('Overture: no release found');
  return last;
}
const touches = (b: Row['bbox'], [w, s, e, n]: Box) => b.xmin <= e && b.xmax >= w && b.ymin <= n && b.ymax >= s;

/** Rows of one kind that touch any of the boxes, for example read('…', 'buildings', 'building', ['height'], boxes). */
export async function read(release: string, theme: string, type: string, columns: string[], boxes: Box[]): Promise<Row[]> {
  const xml = await list(`max-keys=1000&prefix=release/${release}/theme=${theme}/type=${type}/`);
  const files = [...xml.matchAll(/<Key>([^<]+\.parquet)<\/Key><LastModified>[^<]*<\/LastModified>.*?<Size>(\d+)<\/Size>/gs)].map((m) => ({ url: BUCKET + m[1]!, byteLength: Number(m[2]) }));
  if (!files.length) throw new Error(`Overture: no files for ${theme}/${type}`);
  const out: Row[] = [];
  const one = async ({ url, byteLength }: { url: string; byteLength: number }): Promise<Row[]> => {
    const found: Row[] = [], file = await asyncBufferFromUrl({ url, byteLength }), metadata = await parquetMetadataAsync(file);
    let start = 0;
    for (const g of metadata.row_groups) {
      const count = Number(g.num_rows), edge = (name: string, side: 'min_value' | 'max_value') => {
        const c = g.columns.find((x) => x.meta_data?.path_in_schema.join('.') === `bbox.${name}`)?.meta_data?.statistics;
        return Number(c?.[side] ?? (side === 'min_value' ? -Infinity : Infinity));
      };
      const around = { xmin: edge('xmin', 'min_value'), xmax: edge('xmax', 'max_value'), ymin: edge('ymin', 'min_value'), ymax: edge('ymax', 'max_value') };
      if (boxes.some((b) => touches(around, b))) {
        const rows = await parquetReadObjects({ file, metadata, compressors, columns: ['geometry', 'bbox', ...columns], rowStart: start, rowEnd: start + count }) as Row[];
        for (const r of rows) if (boxes.some((b) => touches(r.bbox, b))) found.push(r);
      }
      start += count;
    }
    return found;
  };
  const queue = [...files];
  await Promise.all(Array.from({ length: 16 }, async () => { for (let f = queue.pop(); f; f = queue.pop()) {
    // A broken connection should not cost the whole download.
    for (let tries = 1; ; tries++) try { out.push(...await one(f)); break; } catch (e) { if (tries === 4) throw e; }
  } }));
  return out;
}
