import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { ABOUT, createScout, findResorts, SITE } from '../src/answer.ts';
import type { HandCopied } from '../src/answer.ts';
import { copied } from '../src/copied.ts';
import type { Report } from '../src/report.ts';
import { RESORTS } from '../src/resorts.ts';
import { answerText } from '../src/say.ts';
import type { Trains } from '../src/say.ts';
import { fileStore } from '../src/store.ts';

const file = async (n: string) => JSON.parse(await readFile(new URL(n, import.meta.url), 'utf8')) as unknown;
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const web = (routes: Record<string, unknown>) => {
  const asked: string[] = [];
  const fetcher = (async (url: string) => { asked.push(url); const hit = Object.keys(routes).find((k) => url.includes(k)); return hit ? Response.json(routes[hit]) : new Response('', { status: 404 }); }) as unknown as typeof fetch;
  return { asked, fetch: fetcher };
};
const NOW = Date.parse('2026-12-30T15:00:00Z');
/** The samples are from the morning of this day; whether the lifts still run is worked out from the clock. */
const morning = () => { mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-23T07:00:00Z') }); };
const mountain = async () => ({
  'status/': { at: Date.now(), body: await file('fixtures/openpiste-isola-2000.json') }, liftradar: await file('fixtures/liftradar-isola-2000.json'),
  'terrain/': await file('../data/terrain/isola-2000.json'), 'school-holidays': await file('../data/school-holidays.json'),
});

test('answer: names are found by accent, word and valley, and never guessed', () => {
  const ids = (s: string) => findResorts(s).map((r) => r.id);
  assert.deepEqual(ids('isola'), ['isola-2000']);
  assert.deepEqual(ids("VAL D'ISERE"), ['val-d-isere']);
  assert.ok(ids('Chamonix').length === 5 && ids('chamonix').includes('balme'));
  for (const s of ['Val', 'Zermatt', ' ']) assert.deepEqual(ids(s), []);
});
test('answer: live questions, in both languages', async (c) => {
  morning(); c.after(() => { mock.timers.reset(); });
  const scout = createScout({ store: memory(), ...web(await mountain()) });
  const en = await scout.ask({ about: 'today', resorts: ['Isola 2000'] }), zh = await scout.ask({ about: 'today', resorts: ['Isola 2000'], lang: 'zh' });
  assert.match(en.text, /lifts 13\/17, pistes 28\/45/); assert.match(zh.text, /缆车 13\/17，雪道 28\/45/);
  assert.match(en.text, /top 89 cm/); assert.match(en.text, /Weather: no forecast \(Open-Meteo could not be read\)/);
  assert.ok(en.resorts[0]!.ok && (en.resorts[0]!.data as Report).pistes.length > 0);
  const plain = await scout.ask({ about: 'pistes', resorts: ['isola'] }), mine = await scout.ask({ about: 'pistes', resorts: ['isola'], discipline: 'ski' });
  assert.match(plain.text, /\d+ green: /); assert.ok(!plain.text.includes('good for you'));
  assert.match(mine.text, /2 good for you: /); assert.match(mine.text, /intermediate ski/);
});
test('answer: an old bulletin and an old list say so', async (c) => {
  morning(); c.after(() => { mock.timers.reset(); });
  const scout = createScout({ store: memory(), ...web(await mountain()) }), a = await scout.ask({ resorts: ['isola'] }), r = a.resorts[0]!;
  assert.ok(r.ok);
  const at = Date.parse('2027-01-20T12:00:00Z');
  assert.match(answerText(r.data, 'today', { lang: 'en', suited: false, now: at, date: null }), /EXPIRED/);
  assert.match(answerText(r.data, 'pistes', { lang: 'zh', suited: false, now: at, date: null }), /不是今天的情况/);
});
test('answer: hand-copied data from the website, once an hour, and from the code without it', async () => {
  let now = NOW;
  const body = copied('isola-2000', 'en', new Date(NOW)); for (const v of body.views) v.pass!.checked = '2026-12-29';
  const store = memory(), w = web({ 'copied/isola-2000.en': body }), scout = createScout({ store, fetch: w.fetch, now: () => now });
  assert.match((await scout.ask({ about: 'pass', resorts: ['isola'] })).text, /checked 2026-12-29/);
  await createScout({ store, fetch: w.fetch, now: () => now }).ask({ about: 'bus', resorts: ['isola'] });
  assert.deepEqual(w.asked, [`${SITE}copied/isola-2000.en.json`]);
  now += 3_700_000; await scout.ask({ about: 'rental', resorts: ['isola'] });
  assert.equal(w.asked.length, 2);
  const old = copied('isola-2000', 'en', new Date(NOW - 5 * 86_400_000));
  for (const routes of [{}, { copied: old }, { copied: 'x' }]) assert.match((await createScout({ store: memory(), fetch: web(routes).fetch, now: () => NOW }).ask({ about: 'bus', resorts: ['isola'] })).text, /Wed 30 Dec: out/);
});
test('answer: every resort has words for all hand-copied questions', async () => {
  const scout = createScout({ store: memory(), fetch: web({}).fetch, now: () => NOW, max: 99 });
  for (const lang of ['en', 'zh'] as const) for (const about of ABOUT.slice(3)) {
    const a = await scout.ask({ about, resorts: RESORTS.map((r) => r.id), lang });
    assert.ok(a.resorts.length === RESORTS.length && a.resorts.every((r) => r.ok));
    assert.doesNotMatch(a.text, /undefined|null|NaN|\[object|\u2060/, `${about} ${lang}`);
    if (lang === 'en') assert.doesNotMatch(a.text, /\p{Script=Han}/u, about);
  }
});
test('answer: out of date, unsafe links, and what is not here', async () => {
  const scout = createScout({ store: memory(), fetch: web({}).fetch, now: () => NOW }), a = await scout.ask({ about: 'activities', resorts: ['isola', 'Zermatt', 'Chamonix'] });
  assert.deepEqual(a.unknown, ['Zermatt']); assert.equal(a.resorts.length, 4); assert.equal(a.left.length, 2);
  const r = a.resorts[0]!; assert.ok(r.ok);
  const data = structuredClone(r.data) as HandCopied, say = (lang: 'en' | 'zh') => answerText(data, 'activities', { lang, suited: false, now: NOW, date: null });
  data.services!.expired = true; data.services!.activities[0]!.url = 'javascript:alert(1)';
  assert.match(say('en'), /MAY BE OUT OF DATE/); assert.match(say('zh'), /可能已过期/);
  assert.ok(!say('en').includes('javascript:'));
  assert.match((await scout.ask({ resorts: [] })).text, /^Known: Isola 2000/);
});
test('answer: a resort that fails does not stop the others', async () => {
  const scout = createScout({ store: memory(), fetch: web(await mountain()).fetch, report: async (id) => { if (id === 'auron') throw new Error('broken'); return { resort: { name: 'x', website: '', bulletins: [] }, weather: { origin: { ok: false, source: 's', error: '' }, data: null } } as unknown as Report; } });
  const a = await scout.ask({ about: 'weather', resorts: ['auron', 'isola'] });
  assert.deepEqual(a.resorts.map((r) => r.ok), [false, true]); assert.match(a.text, /Auron: could not be read \(broken\)/);
});
test('answer: trains of today and tomorrow, or of the day asked for', () => {
  const view = copied('serre-chevalier', 'en', new Date(NOW)).views[0]!, d = (date: string) => ({ date, arrive: [{ time: '08:26', from: 'Paris Austerlitz', left: '20:51', leftDay: -1, kind: 'night' }], depart: [{ time: '20:10', to: 'Paris Austerlitz', there: '07:00', thereDay: 1, kind: 'night' }] });
  const trains: Trains = { at: '2026-12-30T05:17:00Z', expired: false, days: [d('2026-12-29'), d('2026-12-30'), { date: '2026-12-31', arrive: [], depart: [] }, d('2027-01-02')] };
  const data = { resort: { id: 'x', name: 'X', website: 'https://x.fr' }, ...view, transit: { ...view.transit!, halts: [{ ...view.transit!.halts[0]!, name: 'Briançon', trains }] } } as unknown as HandCopied;
  const say = (date: string | null) => answerText(data, 'bus', { lang: 'en', suited: false, now: NOW, date });
  assert.match(say(null), /Wed 30 Dec: arrivals 08:26 \(left Paris Austerlitz the day before 20:51, night train\); departures 20:10 \(at Paris Austerlitz the next day 07:00, night train\)/);
  assert.match(say(null), /Thu 31 Dec: arrivals none; departures none/);
  assert.doesNotMatch(say(null), /29 Dec: arr|2 Jan: arr/); assert.match(say('2027-01-02'), /Sat 2 Jan: arrivals 08:26/);
  assert.match(say('2027-02-01'), /Nothing known for Mon 1 Feb/);
});
test('store: one file for each key, and nothing breaks without the folder', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'piste-')), s = fileStore(join(dir, 'a'));
  assert.equal(s.getItem('k'), null); s.setItem('k', 'v'); s.setItem('k', 'w'); s.setItem('other', 'x');
  assert.equal(s.getItem('k'), 'w'); assert.equal((await readdir(join(dir, 'a'))).length, 2);
  await rm(dir, { recursive: true });
});
