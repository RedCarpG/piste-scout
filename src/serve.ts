import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCalendar } from './calendar.ts';
import { parisDay } from './crowd.ts';
import type { CrowdLevel } from './crowd.ts';
import { crowdNotes, LEVELS as CROWD_LEVELS, logCrowd } from './crowdlog.ts';
import type { Rider } from './fit.ts';
import { crowdDays, report } from './report.ts';
import { RESORTS } from './resorts.ts';
import { planRoute } from './route.ts';
import { loadTerrain } from './terrain.ts';
import type { Resort, Snapshot } from './types.ts';

export interface ServeOptions { port: number; home: string; snapshot: (r: Resort) => Promise<Snapshot>; defaults: Record<string, unknown> }

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.gz': 'application/octet-stream',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
/** The only files the page may load: a name looked up in a list, never a path from the request. */
const FILES = new Map<string, URL>([
  ['/', new URL('../web/index.html', import.meta.url)],
  ...['app.js', 'api.js', 'details.js', 'test.js', 'next.js', 'mountain.js', 'heights.js', 'compass.js', 'scene.js', 'air.js', 'weather.js', 'text.js', 'style.css', 'jost.woff2', 'icon.svg', 'icon-180.png', 'icon-512.png', 'site.webmanifest', 'share.png'].map((f) => [`/${f}`, new URL(`../web/${f}`, import.meta.url)] as const),
  ...['alps', ...new Set(RESORTS.flatMap((r) => (r.shared ? [r.shared.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')] : [])))].map((g) => [`/terrain/${g}.backdrop.gz`, new URL(`../data/terrain/${g}.backdrop.gz`, import.meta.url)] as const),
  ...RESORTS.flatMap((r) => ['json', 'relief.gz', 'detail.gz', 'scene.gz'].map((e) => [`/terrain/${r.id}.${e}`, new URL(`../data/terrain/${r.id}.${e}`, import.meta.url)] as const)),
]);

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Forms on other websites cannot send this type without asking first, which this server never allows.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'send application/json');
  let text = '';
  for await (const chunk of req) { text += String(chunk); if (text.length > 10_000) throw new HttpError(413, 'too long'); }
  try { return Object(JSON.parse(text)) as Record<string, unknown>; } catch { throw new HttpError(400, 'not JSON'); }
}

/** Local web page and its data. Listens on this computer only. */
export async function serve(o: ServeOptions): Promise<Server> {
  const calendar = await loadCalendar();
  const find = (id: unknown) => {
    const r = RESORTS.find((x) => x.id === id);
    if (!r) throw new HttpError(404, 'unknown resort');
    return r;
  };
  const json = (res: ServerResponse, value: unknown, status = 200) => { res.writeHead(status, { 'content-type': TYPES['.json']!, 'cache-control': 'no-store' }).end(JSON.stringify(value)); };

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // A page on another site could point its own name at 127.0.0.1; its requests would carry that name.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? '')) throw new HttpError(403, 'local use only');
    const url = new URL(req.url ?? '/', 'http://localhost'), q = url.searchParams;
    if (req.method === 'POST' && url.pathname === '/api/crowd-log') {
      const b = await body(req), r = find(b.resort), actual = CROWD_LEVELS.find((l) => l === b.actual);
      if (!actual) throw new HttpError(400, 'actual must be one of ' + CROWD_LEVELS.join(', '));
      const estimate = crowdDays(r, await o.snapshot(r), calendar, 1)[0]!;
      await logCrowd(o.home, { at: new Date().toISOString(), resort: r.id, date: estimate.date, actual, estimate });
      return json(res, { date: estimate.date, actual });
    }
    if (req.method !== 'GET') throw new HttpError(405, 'method not allowed');
    if (url.pathname === '/api/resorts') return json(res, { defaults: o.defaults, resorts: RESORTS.map(({ id, name, region, shared }) => ({ id, name, region, group: shared?.name ?? '' })) });
    if (url.pathname.startsWith('/api/resorts/')) {
      const [id, what, ...rest] = url.pathname.slice('/api/resorts/'.length).split('/'), r = find(id);
      if (rest.length || (what !== undefined && what !== 'route')) throw new HttpError(404, 'not found');
      const rider: Rider = {
        discipline: pick(q.get('discipline'), ['snowboard', 'ski'] as const, 'snowboard'),
        level: pick(q.get('level'), ['beginner', 'intermediate', 'advanced', 'any'] as const, 'intermediate'),
      };
      if (what === 'route') {
        const stops = q.getAll('stop');
        if (stops.length < 2 || stops.length > 12) throw new HttpError(400, 'send 2 to 12 stops');
        return json(res, planRoute(r, await o.snapshot(r), await loadTerrain(r.id), rider, stops));
      }
      const [s, terrain, notes] = await Promise.all([o.snapshot(r), loadTerrain(r.id), crowdNotes(o.home)]);
      const noted: CrowdLevel | null = notes.find((n) => n.resort === r.id && n.date === parisDay())?.actual ?? null;
      return json(res, { ...report(r, s, terrain, calendar, rider, pick(q.get('lang'), ['en', 'zh'] as const, 'en')), noted });
    }
    const file = FILES.get(url.pathname);
    if (!file) throw new HttpError(404, 'not found');
    const path = fileURLToPath(file), { size } = await stat(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    createReadStream(path).on('error', () => res.destroy()).pipe(res);
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      if (res.headersSent) { res.destroy(); return; }
      if (!(e instanceof HttpError)) console.error(e);
      json(res, { error: e instanceof HttpError ? e.message : 'internal error' }, e instanceof HttpError ? e.status : 500);
    });
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject).listen(o.port, '127.0.0.1', resolve); });
  return server;
}
