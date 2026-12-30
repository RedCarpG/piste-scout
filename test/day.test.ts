import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mock, test } from 'node:test';
import { createScout, isDay } from '../src/answer.ts';
import { compareDays, dayBrief, dayText } from '../src/day.ts';
import type { DayFacts } from '../src/day.ts';
import { dayFacts } from '../src/day.ts';
import type { Report } from '../src/report.ts';

const file = async (n: string) => JSON.parse(await readFile(new URL(n, import.meta.url), 'utf8')) as unknown;
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
/** Snow of 1 cm an hour on the evening of the 25th and 2 mm of rain in all on the 26th; the forecast starts at midnight of `first`. */
const forecast = (first: string) => {
  const time = Array.from({ length: 96 }, (_, i) => new Date(Date.parse(`${first}T00:00:00Z`) + i * 3_600_000).toISOString().slice(0, 16));
  const each = (f: (t: string) => number) => time.map(f);
  return { hourly: { time, temperature_2m: each(() => -4.4), snowfall: each((t) => (t > '2026-12-25T17:00' && t <= '2026-12-25T23:00' ? 1 : 0)), rain: each((t) => (t === '2026-12-26T10:00' ? 2 : 0)), showers: each(() => 0), wind_gusts_10m: each((t) => (t === '2026-12-26T18:00' ? 99 : 40)), wind_direction_10m: each(() => 0), freezing_level_height: each(() => 1500), visibility: each(() => 9999) } };
};
async function setup(first = '2026-12-23', offline = false) {
  const routes: Record<string, unknown> = {
    'status/': { at: Date.now(), body: await file('fixtures/openpiste-isola-2000.json') }, 'liftradar.eu/json/fr/isola-2000.json': await file('fixtures/liftradar-isola-2000.json'),
    'terrain/': await file('../data/terrain/isola-2000.json'), 'school-holidays': await file('../data/school-holidays.json'), 'open-meteo': forecast(first),
  };
  const asked: string[] = [];
  const fetcher = (async (u: string | URL) => { const url = String(u); asked.push(url); const hit = offline ? undefined : Object.keys(routes).find((k) => url.includes(k)); return hit ? Response.json(routes[hit]) : new Response('', { status: 404 }); }) as typeof fetch;
  return { asked, scout: createScout({ store: memory(), fetch: fetcher, now: () => Date.now(), pause: 0 }) };
}
const at = (c: { after(f: () => void): void }, now: string) => { mock.timers.enable({ apis: ['Date'], now: Date.parse(now) }); c.after(() => { mock.timers.reset(); }); };

const base: DayFacts = {
  resort: { id: 'isola-2000', name: 'Isola 2000', website: 'https://isola2000.com' }, date: '2027-01-16', at: '2027-01-14T10:00:00Z',
  opening: { at: '2027-01-14T08:00:00Z', state: 'open', liftsOpen: 14, liftsTotal: 16, onHold: 0 },
  weather: { at: '2027-01-14T10:00:00Z', freshCm: 5, freshFrom: 'eve', gustKmh: 45, rainMm: 0, tempC: [-6, -1] },
  depth: { summitCm: 90, baseCm: 40 }, avalanche: { level: 2, validUntil: null },
  bus: { name: '100% Neige', out: [['06:50', '07:15', '09:05']], back: [['16:51', '18:50', '19:20']], bookable: true, book: 'https://example.com/book', timetable: 'https://example.com/t.pdf', checked: '2026-12-24', expired: false },
  pages: null,
};
const later = (x: Partial<DayFacts>): DayFacts => ({ ...base, at: '2027-01-15T10:00:00Z', ...x });
const codes = (x: Partial<DayFacts>, told = base) => compareDays(told, later(x), 'en').changes.map((c) => c.code);

test('day: calendar days only', () => {
  assert.ok(isDay('2027-02-28')); for (const s of ['2027-02-29', '2027-2-1', 'tomorrow', '']) assert.ok(!isDay(s));
});
test('day: snow from the evening before, wind and rain of the skiing hours, the bus of that day', async (c) => {
  at(c, '2026-12-23T09:00:00Z');
  const { scout } = await setup(), d = await scout.day({ resort: 'isola', date: '2026-12-26', lang: 'zh' });
  assert.deepEqual({ ...d.weather, at: '' }, { at: '', freshCm: 6, freshFrom: 'eve', gustKmh: 40, rainMm: 2, tempC: [-4, -4] });
  assert.equal(d.opening?.state, 'open'); assert.equal(d.opening?.liftsOpen, 2); assert.equal(d.bus?.out.length, 3); assert.equal(d.pages, null);
  assert.match(d.text, /12月26日周六/); assert.match(d.text, /不是那天的/); assert.match(d.text, /12月25日周五中午前/);
});
test('day: on the day itself the snow counts from midnight, and that is no change', async (c) => {
  at(c, '2026-12-26T06:00:00Z');
  const { scout } = await setup('2026-12-26'), d = await scout.day({ resort: 'isola-2000', date: '2026-12-26' });
  assert.equal(d.weather?.freshFrom, 'midnight'); assert.equal(d.weather?.freshCm, 0); assert.match(d.text, /since midnight/);
  const far = { ...base.weather!, freshCm: 30 };
  assert.deepEqual(codes({ weather: { ...far, freshCm: 0, freshFrom: 'midnight' } }, { ...base, weather: far }), []);
});
test('day: nothing readable leaves nulls and says so; the bus comes from the code', async (c) => {
  at(c, '2026-12-23T09:00:00Z');
  const { scout } = await setup('2026-12-23', true), d = await scout.day({ resort: 'isola', date: '2026-12-26', lang: 'zh' });
  assert.equal(d.weather, null); assert.equal(d.opening, null); assert.ok(d.bus);
  assert.match(d.text, /预报：这次没读到/); assert.match(d.text, /没有可用的报告/);
  assert.match((await scout.day({ resort: 'isola', date: '2027-01-20', lang: 'zh' })).text, /只到三天后/);
  await assert.rejects(scout.day({ resort: 'Chamonix', date: '2026-12-26' }), /which one/);
  await assert.rejects(scout.day({ resort: 'Zermatt', date: '2026-12-26' }), /unknown/);
  await assert.rejects(scout.day({ resort: 'isola', date: '2026-13-26' }), /not a day/);
});
test('day: with `pages` only those about buses are asked, once a day', async (c) => {
  at(c, '2026-12-23T09:00:00Z');
  const { scout, asked } = await setup(), before = asked.length, d = await scout.day({ resort: 'isola', date: '2026-12-26', pages: true });
  const official = asked.slice(before).filter((u) => /lignesdazur|is-wp-68/.test(u));
  assert.ok(official.length > 0); assert.ok(!asked.some((u) => u.includes('isola2000.com')));
  // Every page is a 404 here.
  assert.ok(d.pages!.differ.length > 0); assert.match(d.text, /go by the page/);
  const n = asked.length; await scout.day({ resort: 'isola', date: '2026-12-26', pages: true });
  assert.equal(asked.slice(n).filter((u) => /lignesdazur|is-wp-68/.test(u)).length, 0);
});
test('day: small steps are no change, and add up', () => {
  const w = base.weather!;
  const one = compareDays(base, later({ weather: { ...w, freshCm: 12 } }), 'en'); assert.deepEqual(one.changes, []);
  const two = compareDays(one.told, later({ weather: { ...w, freshCm: 16 } }), 'en'); assert.match(two.changes[0]!.text, /from about 5 to about 16 cm/);
  assert.deepEqual(compareDays(two.told, later({ weather: { ...w, freshCm: 16 } }), 'en').changes, []);
});
test('day: wind and rain count when they cross the limit, not by a hair', () => {
  const w = base.weather!;
  assert.deepEqual(codes({ weather: { ...w, gustKmh: 75, rainMm: 6 } }), ['wind', 'rain']);
  assert.deepEqual(codes({ weather: { ...w, gustKmh: 61 } }, { ...base, weather: { ...w, gustKmh: 58 } }), []);
  assert.deepEqual(codes({ weather: { ...w, gustKmh: 40 } }, { ...base, weather: { ...w, gustKmh: 75 } }), ['wind']);
});
test('day: what is not known is never a change, and what was told stays', () => {
  const r = compareDays(base, later({ opening: null, weather: null, depth: null, avalanche: null, bus: null }), 'en');
  assert.deepEqual(r.changes, []); assert.deepEqual({ ...r.told, at: '' }, { ...base, at: '' });
  assert.deepEqual(codes({}, { ...base, opening: null, weather: null, bus: null, avalanche: null }), []);
});
test('day: lifts, a closed resort, avalanche danger and the bus', () => {
  const o = { ...base.opening!, at: '2027-01-15T08:00:00Z' }, bus = { ...base.bus!, out: [['07:50', '08:15', '10:05']] };
  assert.deepEqual(codes({ opening: { ...o, liftsOpen: 12 } }), []);
  assert.match(compareDays(base, later({ opening: { ...o, liftsOpen: 6, onHold: 5 } }), 'zh').changes[0]!.text, /14\/16 变成 6\/16，5 条暂停（09:00 的报告）/);
  assert.deepEqual(codes({ opening: { ...o, state: 'closed', liftsOpen: 0 } }), ['closed']);
  assert.deepEqual(codes({ opening: { ...o, at: base.opening!.at, liftsOpen: 0 } }), []);
  assert.deepEqual(codes({ avalanche: { level: 4, validUntil: null } }), ['avalanche']); assert.deepEqual(codes({ avalanche: { level: 1, validUntil: null } }), []);
  const b = compareDays(base, later({ bus }), 'zh').changes; assert.equal(b[0]!.url, base.bus!.timetable); assert.match(b[0]!.text, /07:50 → 08:15 → 10:05/);
  assert.deepEqual(codes({ bus: { ...base.bus!, bookable: false } }), []);
});
test('day: which reports say how the day goes', () => {
  const opening = (at: string, lifts: string[], state = 'open', dayOver = false) => {
    const gone = { ok: false, source: '', url: '', error: '' }, r = { detail: { ok: true, reportedAt: `2027-01-15T${at}:00+01:00` }, dayOver, lifts: lifts.map((x) => ({ state: x })), summary: { data: { state }, origin: gone }, weather: { origin: gone, data: null }, avalanche: { origin: gone, data: null } };
    const o = dayFacts(base.resort, base.date, Date.parse(base.at), r as unknown as Report, null, null).opening;
    return o && [o.state, o.liftsOpen, o.onHold];
  };
  assert.deepEqual(opening('06:01', ['scheduled', 'scheduled', 'closed']), ['open', 2, 0]);
  // Not started yet, which one source calls the same as held up.
  assert.equal(opening('08:45', ['on_hold', 'on_hold', 'closed']), null); assert.deepEqual(opening('08:45', ['on_hold', 'scheduled', 'closed']), ['open', 2, 0]);
  assert.deepEqual(opening('10:00', ['on_hold', 'on_hold', 'open']), ['open', 1, 2]);
  assert.equal(opening('06:01', ['closed', 'closed'], 'closed'), null); assert.deepEqual(opening('08:30', ['closed', 'closed'], 'closed'), ['closed', 0, 0]);
  assert.equal(opening('10:00', ['closed', 'closed'], 'no_report'), null); assert.equal(opening('19:00', ['closed', 'closed'], 'closed'), null);
  assert.equal(opening('12:00', ['open'], 'open', true), null); assert.equal(opening('12:00', ['unknown', 'open']), null); assert.equal(opening('12:00', []), null);
});
test('day: a page that differs is told once', () => {
  const pages = { at: '2027-01-15T10:00:00Z', differ: [{ what: ['timetable'], url: 'https://example.com/t.pdf', why: 'It is another file now' }], unread: 1, compared: 3 };
  const one = compareDays(base, later({ pages }), 'en'); assert.deepEqual(one.changes.map((x) => x.code), ['timetable']);
  assert.deepEqual(compareDays(one.told, later({ pages }), 'en').changes, []);
  assert.throws(() => compareDays(base, { ...base, date: '2027-01-17' }, 'en'));
  assert.match(dayText(later({ pages }), 'en'), /another file now https/);
});
test('day: one sentence for the day before', () => {
  const eve = later({}), b = dayBrief(eve, 'zh');
  assert.equal(b.short, '新雪约 5 厘米，阵风 45 km/h，大巴今天中午前要订'); assert.equal(b.detail, '缆车 14/16（09:00 的报告）；大巴去 06:50，回 16:51');
  assert.match(dayBrief(later({ weather: null, opening: null }), 'en').short, /could not be read, book the bus by noon today/);
  assert.match(dayBrief(later({ bus: { ...base.bus!, out: [], back: [] } }), 'en').detail, /no ski bus that day/);
});
