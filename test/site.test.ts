import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { browserGetter, site } from '../src/site.ts';

const file = async (n: string) => JSON.parse(await readFile(new URL(n, import.meta.url), 'utf8')) as unknown;
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
/** Answers by URL fragment and counts the requests. */
const web = (routes: Record<string, unknown>) => {
  const asked: string[] = [];
  const fetcher = (async (url: string) => {
    asked.push(url);
    const hit = Object.keys(routes).find((k) => url.includes(k));
    return hit ? Response.json(routes[hit]) : new Response('', { status: 404 });
  }) as unknown as typeof fetch;
  return { asked, fetcher };
};
const pistes = 'https://open-piste.raed.workers.dev/resorts/isola-2000', lifts = 'https://liftradar.eu/json/fr/isola-2000.json';

test('site: one request an hour per source, even when asked twice at once', async () => {
  let now = 1e12;
  const { asked, fetcher } = web({ liftradar: { a: 1 } }), get = browserGetter(memory(), './', fetcher, () => now);
  await Promise.all([get(lifts), get(lifts)]); await get(lifts);
  assert.equal(asked.length, 1);
  now += 3_700_000; await get(lifts);
  assert.equal(asked.length, 2);
});
test('site: piste lists come from the saved copy, unless it is too old', async () => {
  const { asked, fetcher } = web({ 'status/': { at: 1e12, body: { b: 1 } } }), hours = (h: number) => browserGetter(memory(), './', fetcher, () => 1e12 + h * 3_600_000);
  assert.deepEqual(await hours(9)(pistes), { body: { b: 1 }, at: new Date(1e12).toISOString() });
  assert.deepEqual(asked, ['./status/isola-2000.json']);
  await assert.rejects(hours(15)(pistes), /too old/);
});
test('site: a full report without a server, and notes kept in the browser', async () => {
  const { fetcher } = web({
    'status/': { at: Date.now(), body: await file('fixtures/openpiste-isola-2000.json') }, liftradar: await file('fixtures/liftradar-isola-2000.json'),
    'terrain/': await file('../data/terrain/isola-2000.json'), 'school-holidays': await file('../data/school-holidays.json'),
  });
  const s = site(memory(), './', fetcher), ask = () => s.report('isola-2000', { discipline: 'snowboard', level: 'advanced' }, 'en');
  await s.note('isola-2000', 'busy');
  const r = await ask();
  assert.ok(r.summary.data!.liftsOpen === 13 && r.pistes.some((p) => p.verdict === 'good') && r.crowd.length === 7);
  assert.ok(!r.weather.origin.ok, 'a source that fails does not stop the others');
  assert.equal(r.noted, 'busy');
  assert.equal(r.cameras[0]!.shows, 'lift');
});
