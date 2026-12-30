import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mock, test } from 'node:test';
import { createScout, SITE } from '../src/answer.ts';
import { loadCalendar } from '../src/calendar.ts';
import { report } from '../src/report.ts';
import { RESORTS } from '../src/resorts.ts';
import { findSpots, SPOTS } from '../src/spots.ts';
import { loadTerrain } from '../src/terrain.ts';
import type { Snapshot } from '../src/types.ts';

const no = { ok: false, source: 'x', url: '', readAt: '', error: '' }, none = { summary: no, detail: no, weather: no, avalanche: no, trains: no } as unknown as Snapshot;
const spots = async (id: string, lang: 'en' | 'zh') => report(RESORTS.find((r) => r.id === id)!, none, await loadTerrain(id), await loadCalendar(), { discipline: 'ski', level: 'any' }, lang).spots;
const scout = createScout({ store: { getItem: () => null, setItem() {} }, report: async (id, rider, lang) => report(RESORTS.find((r) => r.id === id)!, none, await loadTerrain(id), await loadCalendar(), rider, lang) });

test('spots: every link is one of a kind, fit for an address and the same in both languages', async () => {
  for (const r of RESORTS) {
    const en = await spots(r.id, 'en'), zh = await spots(r.id, 'zh'), keys = en.map((s) => `${s.kind}/${s.id}`);
    assert.deepEqual(zh.map((s) => `${s.kind}/${s.id}`), keys, r.id);
    assert.equal(new Set(keys).size, keys.length, r.id);
    for (const s of en) { assert.ok(SPOTS.includes(s.kind)); assert.match(s.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${r.id} ${s.name}`); }
  }
});
test('spots: the number leads to the entry of the report', async () => {
  const d = report(RESORTS.find((r) => r.id === 'isola-2000')!, none, await loadTerrain('isola-2000'), await loadCalendar(), { discipline: 'ski', level: 'any' }, 'zh');
  const lists = { piste: d.pistes, entrance: d.entrances, stop: d.transit!.halts, rental: d.services!.rental, activity: d.services!.activities, camera: d.cameras };
  for (const s of d.spots) if (s.kind !== 'lift' && typeof s.ref === 'number') assert.equal(lists[s.kind][s.ref as number]!.name, s.name);
});
test('spots: whole words only, and all that fit', async () => {
  const all = await spots('isola-2000', 'en');
  assert.deepEqual(findSpots('AVENUE', all).map((s) => s.id), ['avenue']);
  for (const s of ['aven', ' ', 'Zermatt']) assert.deepEqual(findSpots(s, all), []);
  assert.ok(findSpots('intersport', all).length > 1);
});
test('locate: one place, a list, a resort, or a question', async () => {
  const one = await scout.locate({ resort: 'isola', place: 'isoglisse' });
  assert.equal(one.hash, '#isola-2000/rental/isoglisse'); assert.equal(one.url, `${SITE}#isola-2000/rental/isoglisse`); assert.equal(one.spot!.kind, 'rental');
  assert.equal((await scout.locate({ resort: 'isola', kind: 'pass' })).hash, '#isola-2000/pass');
  assert.equal((await scout.locate({ resort: 'isola', kind: 'activity', place: 'nothing' })).hash, '#isola-2000/activity');
  assert.equal((await scout.locate({ resort: 'isola' })).hash, '#isola-2000');
  const many = await scout.locate({ resort: 'isola', place: 'intersport' });
  assert.ok(many.spot === null && many.spots.length > 1 && many.hash === '#isola-2000');
  const valley = await scout.locate({ resort: 'chamonix', place: 'x' });
  assert.ok(valley.resort === null && valley.resorts.length === 5 && valley.hash === '');
});
test('locate: activities are found by their Chinese name as well', async () => {
  const zh = (await spots('isola-2000', 'zh')).find((s) => s.kind === 'activity' && /\p{Script=Han}/u.test(s.name))!;
  assert.equal((await scout.locate({ resort: 'isola', place: zh.name, lang: 'zh' })).spot!.id, zh.id);
});
test('locate: says what is known about the place, and what is not', async (c) => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-23T07:00:00Z') }); c.after(() => { mock.timers.reset(); });
  const file = async (n: string) => JSON.parse(await readFile(new URL(n, import.meta.url), 'utf8')) as unknown;
  const routes: Record<string, unknown> = { 'status/': { at: Date.now(), body: await file('fixtures/openpiste-isola-2000.json') }, liftradar: await file('fixtures/liftradar-isola-2000.json'), 'terrain/': await file('../data/terrain/isola-2000.json'), 'school-holidays': await file('../data/school-holidays.json') };
  const live = createScout({ store: { getItem: () => null, setItem() {} }, fetch: (async (url: string) => { const hit = Object.keys(routes).find((k) => url.includes(k)); return hit ? Response.json(routes[hit]) : new Response('', { status: 404 }); }) as unknown as typeof fetch });
  const say = async (place: string, lang: 'en' | 'zh' = 'zh') => (await live.locate({ resort: 'isola', place, lang })).text;
  assert.match(await say('levant'), /LEVANT，绿道：今天计划开，还没说已经开了，已压雪\n开放情况：open-piste，12月23日 06:01 发布的$/);
  assert.match(await say('levant', 'en'), /LEVANT, green: planned to open today, not reported open yet, groomed/);
  // On the map, but not in the list of that day.
  assert.match(await say('avenue'), /Avenue，蓝道：开没开不知道（当天的清单里没有它/);
  assert.match(await say('isoglisse'), /P1 停车场.*https:.*\n资料 .*核对的/);
  assert.equal(await say('nothing'), '');
  mock.timers.setTime(Date.parse('2026-12-26T07:00:00Z'));
  assert.match(await say('levant'), /开没开不知道（open-piste and LiftRadar 这次没读到）/);
  // Saved today, but the resort wrote it days ago.
  (routes['status/'] as { at: number }).at = Date.now();
  assert.match(await say('levant'), /旧清单里写的是没开，不是今天的情况.*\n.*超过一天/);
});
test('page: every kind of link is handled', async () => {
  const page = await readFile(new URL('../web/app.js', import.meta.url), 'utf8');
  for (const k of SPOTS) assert.ok(page.includes(`'${k}'`) || page.includes(`${k}: '`), k);
});
