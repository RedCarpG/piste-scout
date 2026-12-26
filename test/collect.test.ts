import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collect } from '../src/collect.ts';
import { append, latest } from '../src/history.ts';
import { cachedGetter } from '../src/http.ts';
import type { GetJson } from '../src/http.ts';
import { RESORTS } from '../src/resorts.ts';
import { parseSummary } from '../src/sources/liftradar.ts';
import type { Resort, Snapshot } from '../src/types.ts';

const fixture = async (n: string) => JSON.parse(await readFile(new URL(`fixtures/${n}.json`, import.meta.url), 'utf8')) as unknown;
const by = (id: string): Resort => RESORTS.find((r) => r.id === id)!;
// Written from the documented response format, not recorded.
const forecast = { hourly: { time: ['2026-12-23T10:00'], temperature_2m: [-4], snowfall: [1.5], rain: [0], wind_gusts_10m: [80], freezing_level_height: [1500] } };

/** Answers by URL fragment; anything not listed fails. */
const web = (routes: [string, unknown][]): GetJson => async (url) => {
  const hit = routes.find(([part]) => url.includes(part));
  if (!hit) throw new Error('HTTP 503');
  return { body: hit[1], at: new Date().toISOString() };
};
const isola = async () => web([
  ['liftradar', await fixture('liftradar-isola-2000')], ['open-piste', await fixture('openpiste-isola-2000')], ['open-meteo', forecast],
]);

test('reads every source and keeps where each value came from', async () => {
  const s = await collect(by('isola-2000'), await isola());
  assert.ok(s.summary.ok && s.avalanche.ok && s.detail.ok && s.weather.ok);
  assert.equal(s.summary.data.liftsOpen, 13);
  assert.equal(s.detail.source, 'open-piste');
  assert.deepEqual(s.detail.data.lifts[0]!.hours, ['09:00', '17:15']);
  assert.equal(s.weather.data[0]!.gustKmh, 80);
  assert.equal(s.weather.data[0]!.visibilityM, null, 'a missing value is null, not 0');
});

test('avalanche level comes from the official bulletin, not from open-piste', async () => {
  const other = (await fixture('openpiste-isola-2000')) as { weather: { avalanche_risk: number } };
  assert.equal(other.weather.avalanche_risk, 3);
  const s = await collect(by('isola-2000'), await isola());
  assert.ok(s.avalanche.ok);
  assert.equal(s.avalanche.data.level, 2);
  assert.equal(s.avalanche.data.massif, 'Mercantour');
});

test('snowshoe trails are not pistes', async () => {
  const s = await collect(by('isola-2000'), await isola());
  assert.ok(s.detail.ok);
  assert.ok(!s.detail.data.pistes.some((p) => p.name.includes('RAQUETTE')));
});

test('a resort without a report says so instead of showing zero open lifts', async () => {
  const s = await collect(by('auron'), web([
    ['details', { lifts: null, slopes: null }], ['liftradar', await fixture('liftradar-auron')], ['open-piste', await fixture('openpiste-auron')],
  ]));
  assert.ok(s.summary.ok);
  assert.equal(s.summary.data.state, 'no_report');
  assert.equal(s.summary.data.liftsOpen, null);
  assert.equal(s.detail.ok, false);
});

test('a snow depth that cannot be true counts as missing', async () => {
  const body = (await fixture('liftradar-isola-2000')) as { snow: object };
  const s = await collect(by('valberg'), web([['details', {}], ['liftradar', { ...body, snow: { ...body.snow, mountain_cm: 3740 } }]]));
  assert.ok(s.summary.ok);
  assert.deepEqual([s.summary.data.snowSummitCm, s.summary.data.snowBaseCm], [null, 66]);
});

test('uses LiftRadar for pistes when open-piste has none', async () => {
  const s = await collect(by('serre-chevalier'), web([['details', await fixture('liftradar-details-serre-chevalier')]]));
  assert.ok(s.detail.ok);
  assert.equal(s.detail.source, 'LiftRadar');
  assert.deepEqual(s.detail.data.pistes[0], { name: 'BERGERS', difficulty: 'green', state: 'open', grooming: 'unknown' });
});

test('the newer of two lists decides what is open, and the grooming is kept', async () => {
  // Valberg on 23 Dec 2026: open-piste last read it at 5:01 UTC, LiftRadar at 12:41 UTC with three more pistes open.
  const piste = (name: string, status: string) => ({ name, status, difficulty: 'blue', activity_type: 'downhill', grooming: 'groomed' });
  const saved = { pistes_updated_at: '2026-12-23T05:01:09.630Z', lifts: [{ name: 'TSD Eguilles', status: 'out_of_period' }], pistes: [piste('Combe Sainte Marie', 'out_of_period'), piste('Gentianes', 'open'), piste('Twin', 'open'), piste('Twin', 'closed')] };
  const list = (fetched_at: string) => ({ updated_at: null, fetched_at, lifts: [{ name: 'TSD EGUILLES', status: 'open' }], slopes: [{ name: 'Combe Sainte Marie', status: 'open' }, { name: 'Gentianes', status: 'closed' }, { name: 'Twin', status: 'closed' }, { name: 'Genêts', status: 'open', colour: 'red' }] });
  const ask = async (at: string) => { const { detail } = await collect(by('valberg'), web([['details', list(at)], ['open-piste', saved]])); assert.ok(detail.ok); return detail; };

  const s = await ask('2026-12-23T13:41:45+01:00');
  assert.equal(s.source, 'LiftRadar + open-piste');
  assert.equal(s.reportedAt, '2026-12-23T13:41:45+01:00');
  assert.equal(s.data.lifts[0]!.state, 'open');
  assert.deepEqual(s.data.pistes.map((p) => [p.name, p.state, p.grooming]), [
    ['Combe Sainte Marie', 'open', 'groomed'], ['Gentianes', 'closed', 'groomed'], ['Twin', 'open', 'groomed'], ['Twin', 'closed', 'groomed'], ['Genêts', 'open', 'unknown'],
  ]);

  const old = await ask('2026-12-23T05:41:45+01:00');
  assert.equal(old.source, 'open-piste');
  assert.equal(old.data.pistes[0]!.state, 'closed');
});

test('after the lifts stop, the day stays as it was last reported while they ran', async () => {
  // La Plagne on 25 Dec 2026: open-piste read it at 22:00 with every piste closed for the night; LiftRadar had read it at 13:41.
  const piste = (name: string, status: string) => ({ name, status, difficulty: 'blue', activity_type: 'downhill', grooming: 'groomed' });
  const lift = (name: string, status: string) => ({ name, status, lift_type: 'chairlift', opening_time: '09:05', closing_time: '16:40' });
  // One gondola between villages runs until 23:30. The skiing day still ends when most lifts stop.
  const night = { pistes_updated_at: '2026-12-25T21:00:56Z', lifts: [lift('Arpette', 'closed'), lift('Bergerie', 'scheduled'), lift('Colosses', 'closed'), { ...lift('Télémétro', 'open'), closing_time: '23:30' }], pistes: [piste('Mira', 'closed'), piste('Kamikaze', 'closed'), piste('Mont Blanc', 'scheduled')] };
  const day = { updated_at: null, fetched_at: '2026-12-25T13:41:51+01:00', lifts: [{ name: 'ARPETTE', status: 'open' }], slopes: [{ name: 'Mira', status: 'open' }, { name: 'Kamikaze', status: 'closed' }] };
  const at = (iso: string, sources: [string, unknown][]) => collect(by('la-plagne'), web(sources), undefined, Date.parse(iso));

  const { detail } = await at('2026-12-26T02:06:00+01:00', [['details', day], ['open-piste', night]]);
  assert.ok(detail.ok);
  assert.equal(detail.data.over, true);
  assert.equal(detail.reportedAt, '2026-12-25T13:41:51+01:00', 'the time is that of the list shown');
  assert.deepEqual(detail.data.pistes.map((p) => [p.name, p.state, p.grooming]), [['Mira', 'open', 'groomed'], ['Kamikaze', 'closed', 'groomed'], ['Mont Blanc', 'closed', 'groomed']]);
  assert.deepEqual(detail.data.lifts.map((l) => [l.name, l.state]), [['Arpette', 'open'], ['Bergerie', 'closed'], ['Colosses', 'closed'], ['Télémétro', 'open']], 'what was only planned did not open');

  // The same night without the earlier list: only what the evening says, and nothing is planned any more.
  const alone = await at('2026-12-26T02:06:00+01:00', [['open-piste', night]]);
  assert.ok(alone.detail.ok && alone.detail.data.over);
  assert.ok(alone.detail.data.pistes.every((p) => p.state === 'closed'));

  // Before the lifts start, a plan for the day is a plan, and during the day nothing is over.
  const morning = { ...night, pistes_updated_at: '2026-12-26T05:01:00Z' };
  const early = await at('2026-12-26T07:30:00+01:00', [['details', day], ['open-piste', morning]]);
  assert.ok(early.detail.ok && !early.detail.data.over);
  assert.equal(early.detail.data.pistes[2]!.state, 'scheduled');
  // With no hours in the list nobody can tell when the day ends.
  const bare = { ...night, lifts: [{ name: 'Arpette', status: 'scheduled', lift_type: 'chairlift' }] };
  const unknown = await at('2026-12-26T02:06:00+01:00', [['open-piste', bare]]);
  assert.ok(unknown.detail.ok && !unknown.detail.data.over && unknown.detail.data.lifts[0]!.state === 'scheduled');
});

test('one failing source leaves the others alone', async () => {
  const s = await collect(by('isola-2000'), web([['open-piste', await fixture('openpiste-isola-2000')]]));
  assert.ok(!s.summary.ok && !s.weather.ok && s.detail.ok);
});

test('a failed source falls back to the last value, marked stale, for one day', async () => {
  const good = await collect(by('isola-2000'), await isola()), down = web([]);
  const s = await collect(by('isola-2000'), down, good);
  assert.ok(s.summary.ok && s.detail.ok);
  assert.ok(s.summary.stale && s.detail.stale);
  const old = structuredClone(good);
  for (const v of [old.summary, old.detail]) if (v.ok) v.readAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
  const t = await collect(by('isola-2000'), down, old);
  assert.ok(!t.summary.ok && !t.detail.ok);
});

test('history only grows when something changed', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ps-')), s = await collect(by('isola-2000'), await isola());
  assert.equal(await append(dir, s), true);
  const again = structuredClone(s) as Snapshot;
  if (again.summary.ok) again.summary.readAt = '2030-01-01T00:00:00.000Z';
  assert.equal(await append(dir, again), false);
  if (again.summary.ok) again.summary.data.liftsOpen = 14;
  assert.equal(await append(dir, again), true);
  assert.deepEqual(await latest(dir, s.resort), again);
});

test('asks a source at most once an hour, then revalidates', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ps-')), seen: (string | null)[] = [];
  let now = 1_000_000;
  const fake = (async (_: unknown, init?: RequestInit) => {
    const tag = new Headers(init?.headers).get('if-none-match');
    seen.push(tag);
    return tag ? new Response(null, { status: 304 }) : new Response('{"a":1}', { headers: { etag: '"x"' } });
  }) as typeof fetch;
  const get = cachedGetter(dir, fake, () => now);
  await get('https://example.com/a'); await get('https://example.com/a');
  assert.deepEqual(seen, [null]);
  now += 3_600_001;
  const r = await get('https://example.com/a');
  assert.deepEqual(seen, [null, '"x"']);
  assert.deepEqual(r, { body: { a: 1 }, at: new Date(now).toISOString() });
});

test('one place in a valley takes its own part of the shared report', async () => {
  const lift = (name: string, sector: string, status = 'open') => ({ name, sector, status, lift_type: 'gondola' }), piste = (name: string, sector: string, difficulty: string, status = 'open') => ({ name, sector, difficulty, status, activity_type: 'downhill' });
  const valley = { lifts_updated_at: '2026-12-24T05:00:00Z', pistes_updated_at: '2026-12-24T05:00:00Z',
    lifts: [lift('TC FLEGERE', 'FLEGERE'), lift('TC PLANPRAZ', 'BREVENT'), lift('TC LOGNAN', 'GRANDS MONTETS')],
    pistes: [piste('BLANCHOTS', 'BREVENT', 'blue'), piste('BLANCHOTS', 'GRANDS MONTETS', 'black', 'closed'), piste('TRAPPE', 'FLEGERE', 'green', 'closed')] };
  const later = { fetched_at: '2026-12-24T12:00:00Z', lifts: [{ name: 'TC FLEGERE', status: 'closed' }, { name: 'TC PLANPRAZ', status: 'open' }, { name: 'TC LOGNAN', status: 'open' }],
    slopes: [{ name: 'BLANCHOTS', colour: 'blue', status: 'closed' }, { name: 'BLANCHOTS', colour: 'black', status: 'open' }, { name: 'TRAPPE', colour: 'green', status: 'open' }] };
  const whole = await fixture('liftradar-isola-2000'), r = by('brevent-flegere');
  const s = await collect(r, web([['details', later], ['liftradar', whole], ['open-piste', valley]]));
  assert.ok(s.detail.ok && s.summary.ok);
  assert.deepEqual(s.detail.data.lifts.map((l) => [l.name, l.state]), [['TC FLEGERE', 'closed'], ['TC PLANPRAZ', 'open']]);
  assert.deepEqual(s.detail.data.pistes.map((p) => [p.name, p.state]), [['BLANCHOTS', 'open'], ['TRAPPE', 'open']], 'a name that two places share keeps the state from its own sector');
  const { liftsOpen, liftsTotal, pistesOpen, pistesTotal } = s.summary.data;
  assert.deepEqual([liftsOpen, liftsTotal, pistesOpen, pistesTotal], [1, 2, 2, 2]);
  const alone = await collect(r, web([['details', later], ['liftradar', whole]]));
  assert.ok(!alone.detail.ok && alone.summary.ok, 'LiftRadar alone cannot tell which part of the valley a lift is in');
  assert.equal(alone.summary.data.liftsOpen, null);
});

test('a place without pistes counts none, waits with a delayed lift, and leaves out what is only an elevator', async () => {
  const lift = (name: string, sector: string, status: string, lift_type = 'cable_car') => ({ name, sector, status, lift_type });
  const valley = { lifts_updated_at: '2026-12-24T05:00:00Z', lifts: [lift('ASCENSEUR', 'AIGUILLE DU MIDI', 'open', 'elevator'), lift("TPH PLAN DE L'AIGUILLE", 'AIGUILLE DU MIDI', 'delayed'), lift('TC MER DE GLACE', 'SITE DU MONTENVERS', 'open', 'gondola'), lift('TC FLEGERE', 'FLEGERE', 'open')],
    pistes: [{ name: 'GROTTE DE GLACE', sector: 'SITE DU MONTENVERS', difficulty: null, status: 'open', activity_type: 'other' }] };
  const s = await collect(by('aiguille-du-midi'), web([['details', { slopes: [] }], ['liftradar', await fixture('liftradar-isola-2000')], ['open-piste', valley]]));
  assert.ok(s.detail.ok && s.summary.ok);
  assert.deepEqual(s.detail.data.lifts.map((l) => [l.name, l.state]), [["TPH PLAN DE L'AIGUILLE", 'on_hold'], ['TC MER DE GLACE', 'open']]);
  const { liftsOpen, liftsTotal, pistesOpen, pistesTotal } = s.summary.data;
  assert.deepEqual([liftsOpen, liftsTotal, pistesOpen, pistesTotal], [1, 2, null, null]);
});

test('the depth at the base is one of the resort, not of a town far below', () => {
  const arcs = RESORTS.find((x) => x.id === 'les-arcs')!, station = (name: string, elevation_m: number, depth_cm: number | null) => ({ name, elevation_m, depth_cm });
  const low = (valley_cm: number | null, ...stations: object[]) => { const { data } = parseSummary({ status: 'open', snow: { mountain_cm: 247, valley_cm, stations } }, arcs); return [data.snowBaseCm, data.snowBaseAt?.m ?? null]; };
  const top = station('GRAND COL', 3000, 247), town = station('BOURG ST MAURICE', 800, 0), village = station('ARC 1600', 1600, 48);
  assert.deepEqual(low(0, top, station('ARC 1800', 1800, 49), village, town), [48, 1600]);
  assert.deepEqual(low(0, top, town), [null, null], 'the top is not the base');
  assert.deepEqual(low(48, top, village), [48, 1600]);
  assert.deepEqual(low(48), [48, null]);
  assert.deepEqual(low(null, top), [null, null]);
});

test('each place in a valley has its own depth, and the only depth of a village is not that of the top', () => {
  const at = (name: string, elevation_m: number, depth_cm: number) => ({ name, elevation_m, depth_cm });
  const read = (id: string, mountain_cm: number, valley_cm: number | null, stations: object[]) => { const d = parseSummary({ status: 'open', snow: { mountain_cm, valley_cm, stations } }, by(id)).data; return [d.snowSummitCm, d.snowBaseCm, d.snowBaseAt?.m ?? null]; };
  // As reported on 25 December 2026.
  const valley = [at('Chamonix', 1035, 5), at('Aiguille du Midi', 3842, 320), at('Montenvers', 1913, 85), at('Brévent', 2525, 164), at('Flégère', 2385, 195), at('Balme Tour-Vallorcine', 2270, 100), at('Les Houches', 1900, 55), at('Grands Montets', 2765, 290)];
  assert.deepEqual(['brevent-flegere', 'grands-montets', 'balme', 'les-houches'].map((id) => read(id, 320, 5, valley)), [[164, null, null], [290, null, null], [100, null, null], [55, null, null]]);
  assert.deepEqual(read('balme', 320, 5, []), [null, null, null], 'the figure of the valley is not used instead');
  assert.deepEqual(read('valberg', 40, null, [at('STATION', 1700, 40)]), [null, 40, 1700]);
  assert.deepEqual(read('serre-chevalier', 180, 35, [at('Bas station', 1400, 35), at('Haut station', 2800, 180), at('Intermédiaire', 2100, 90)]), [180, 35, 1400]);
});
