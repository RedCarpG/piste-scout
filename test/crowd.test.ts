import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadCalendar } from '../src/calendar.ts';
import { crowd } from '../src/crowd.ts';
import type { CrowdInput } from '../src/crowd.ts';
import { matchLifts } from '../src/match.ts';
import { serve } from '../src/serve.ts';
import type { Hour, Snapshot } from '../src/types.ts';

const calendar = await loadCalendar();
const near = { zone: 'B', dayTrips: true } as const, far = { zone: 'B', dayTrips: false } as const;
const at = (r: typeof near | typeof far, date: string, extra: Partial<CrowdInput> = {}) => crowd(r, date, { calendar, ...extra });
const codes = (c: ReturnType<typeof crowd>) => c.reasons.map((r) => r.code);

test('crowd: workdays, weekends and holidays', () => {
  assert.equal(at(near, '2027-01-12').level, 'quiet');
  assert.equal(at(near, '2027-01-16').level, 'medium');
  assert.equal(at(far, '2026-12-22').level, 'busy');
  assert.equal(at(far, '2026-12-29').level, 'peak');
  assert.ok(codes(at(far, '2026-12-22')).includes('christmasWeek'));
  assert.ok(codes(at(far, '2027-01-01')).includes('newYearWeek'));
  assert.ok(codes(at(far, '2027-01-02')).includes('christmasWeek'), 'a new week starts on Saturday');
});
test('crowd: the day pupils go back is not a holiday', () => {
  assert.ok(codes(at(near, '2027-01-03')).includes('zones'));
  assert.deepEqual(codes(at(near, '2027-01-04')), ['workday', 'noWeather']);
});
test('crowd: changeover Saturday empties weekly resorts, not day-trip ones', () => {
  assert.ok(at(far, '2027-02-27').score < at(far, '2027-02-26').score);
  assert.ok(at(near, '2027-02-27').score > at(near, '2027-02-26').score);
});
test('crowd: Easter Monday is a public holiday, and unknown dates say so', () => {
  assert.ok(codes(at(near, '2028-04-17')).includes('publicHoliday'));
  assert.ok(codes(at(near, '2028-01-11')).includes('noCalendar'));
});
test('crowd: snow overnight adds, strong wind removes', () => {
  const hour = (time: string, x: Partial<Hour>) => ({ time, ...x }) as Hour;
  const snow = hour('2027-01-12T02:00+01:00', { snowfallCm: 12 });
  assert.equal(at(near, '2027-01-12', { hours: [snow, hour('2027-01-12T10:00+01:00', { gustKmh: 20 })] }).score, 1);
  assert.equal(at(near, '2027-01-12', { hours: [snow, hour('2027-01-12T10:00+01:00', { gustKmh: 90 })] }).score, -1);
});
test('lifts: codes and types tell lifts with one name apart', () => {
  const t = (id: string, name: string, type: string) => ({ id, name, type, bottomM: 1, topM: 2, lengthM: 3, seconds: null, oneWay: false, line: [] });
  const lift = (name: string, type: string) => ({ name, type, state: 'open' as const });
  const lines = [t('a', 'TSD6 Prorel', 'chair_lift'), t('b', 'Prorel', 'magic_carpet'), t('c', 'TKE1Alpage', 'drag_lift'), t('d', 'Bas 1', 'platter'), t('e', 'Bas 2', 'platter')];
  const rows = matchLifts([lift('Télésiège PROREL', 'chairlift'), lift('Téléski ALPAGE', 'draglift'), lift('Téléski BAS', 'draglift')], lines, {});
  assert.deepEqual(rows.map((r) => r.terrain?.id ?? null), ['a', 'c', null]);
});

test('server: serves the page, refuses other hosts, forms and paths', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'piste-scout-'));
  const none = { ok: false, source: 'test', url: '', error: 'offline' };
  const snapshot = async () => ({ summary: none, avalanche: none, weather: none, detail: none }) as unknown as Snapshot;
  const server = await serve({ port: 0, home, snapshot, defaults: {} });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const { port } = server.address() as AddressInfo;
  const call = (path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) => new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = request({ port, host: '127.0.0.1', path, method: o.method ?? 'GET', headers: o.headers }, (res) => {
      let text = ''; res.setEncoding('utf8').on('data', (c: string) => { text += c; }).on('end', () => resolve({ status: res.statusCode!, text }));
    });
    req.on('error', reject).end(o.body);
  });
  for (const p of ['/', '/api.js', '/mountain.js', '/jost.woff2', '/terrain/auron.json', '/terrain/auron.relief.gz']) assert.equal((await call(p)).status, 200, p);
  for (const p of ['/../package.json', '/terrain/..%2f..%2fpackage.json', '/api/resorts/nope']) assert.equal((await call(p)).status, 404, p);
  assert.equal((await call('/api/resorts', { headers: { host: 'evil.test' } })).status, 403);
  const report = JSON.parse((await call('/api/resorts/isola-2000?lang=zh')).text);
  assert.equal(report.crowd.length, 7);
  assert.ok(report.pistes.length > 20 && report.pistes.every((p: { state: string }) => p.state === 'unknown'), 'without a report the map still says what suits you');
  const post = (type: string, actual: string) => call('/api/crowd-log', { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify({ resort: 'auron', actual }) });
  assert.equal((await post('text/plain', 'busy')).status, 415);
  assert.equal((await post('application/json', 'lots')).status, 400);
  assert.equal((await post('application/json', 'busy')).status, 200);
  assert.match(await readFile(join(home, 'crowd-log.jsonl'), 'utf8'), /"actual":"busy"/);
  assert.equal(JSON.parse((await call('/api/resorts/auron')).text).noted, 'busy');
});
