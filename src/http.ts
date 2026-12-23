import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const HOUR = 3_600_000;
interface Cached { at: number; etag: string | null; body: unknown }
export type GetJson = (url: string) => Promise<{ body: unknown; at: string }>;

/**
 * JSON over HTTP with a one-hour disk cache and ETag revalidation. The sources are free
 * services that ask not to be read more than once an hour.
 */
export function cachedGetter(dir: string, fetcher: typeof fetch = fetch, now = Date.now): GetJson {
  return async (url) => {
    const file = join(dir, createHash('sha256').update(url).digest('hex').slice(0, 24) + '.json');
    let old: Cached | null = null;
    try { old = JSON.parse(await readFile(file, 'utf8')) as Cached; } catch { /* no usable cache */ }
    if (old && now() - old.at < HOUR) return { body: old.body, at: new Date(old.at).toISOString() };
    const headers: Record<string, string> = { 'user-agent': 'piste-scout/0.1', accept: 'application/json' };
    if (old?.etag) headers['if-none-match'] = old.etag;
    const res = await fetcher(url, { headers, signal: AbortSignal.timeout(20_000) });
    let next: Cached;
    if (res.status === 304 && old) next = { ...old, at: now() };
    else if (!res.ok) throw new Error(`HTTP ${res.status}`);
    else next = { at: now(), etag: res.headers.get('etag'), body: await res.json() };
    await mkdir(dir, { recursive: true });
    await writeFile(file, JSON.stringify(next));
    return { body: next.body, at: new Date(next.at).toISOString() };
  };
}
