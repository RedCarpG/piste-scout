import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScout } from '../src/answer.ts';
import { pagesOf } from '../src/check.ts';
import { copied } from '../src/copied.ts';
import { checkedText } from '../src/say.ts';

const T = Date.parse('2026-12-30T15:00:00Z'), HOUR = 3_600_000;
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const page = { url: 'https://shop.example.com/prices', what: ['Pass'], values: ['€46.00'], said: ['€46.00'] };
function setup(pages: unknown = [page]) {
  const s = { now: T, asked: 0, body: '<p>46 €</p>', status: 200, pages };
  const fetcher = (async (u: string | URL) => {
    const url = String(u);
    if (url.includes('/copied/')) return Response.json({ ...copied('auron', 'en', new Date(s.now)), pages: s.pages });
    s.asked++;
    return new Response(s.body, { status: s.status });
  }) as typeof fetch;
  const store = memory(), scout = (signal?: AbortSignal) => createScout({ store, fetch: fetcher, now: () => s.now, pause: 0, signal });
  return { s, scout };
}

test('recheck: once a day, also for a new program with the same store', async () => {
  const { s, scout } = setup(), a = await scout().check({ resorts: ['Auron', 'Zermatt'] });
  assert.equal(a.resorts[0]!.checked.same.length, 1); assert.deepEqual(a.unknown, ['Zermatt']);
  assert.match(a.text, /2026-12-30 16:00 Paris time/); assert.match(a.text, /not that nothing was added/); assert.match(a.text, /Not here: Zermatt/);
  s.now += 23 * HOUR; await scout().check({ resorts: ['auron'] }); assert.equal(s.asked, 1);
  s.now += 2 * HOUR; await scout().check({ resorts: ['auron'] }); assert.equal(s.asked, 2);
});
test('recheck: asked twice at once it runs once', async () => {
  const { s, scout } = setup(), one = scout();
  await Promise.all([one.check({ resorts: ['auron'] }), one.check({ resorts: ['auron'] })]);
  assert.equal(s.asked, 1);
});
test('recheck: a page that failed is asked again soon, and is never the same', async () => {
  const { s, scout } = setup(); s.status = 500;
  const a = await scout().check({ resorts: ['auron'], lang: 'en' });
  assert.equal(a.resorts[0]!.checked.unread.length, 1); assert.match(a.text, /so not checked/);
  s.status = 200; s.now += HOUR / 12; await scout().check({ resorts: ['auron'] }); assert.equal(s.asked, 1);
  s.now += HOUR / 6; assert.equal((await scout().check({ resorts: ['auron'] })).resorts[0]!.checked.same.length, 1);
});
test('recheck: a website that refuses programs is not asked again the same day', async () => {
  const { s, scout } = setup(); s.status = 403;
  assert.equal((await scout().check({ resorts: ['auron'] })).resorts[0]!.checked.unread[0]!.reason, 'refused');
  s.now += 2 * HOUR; await scout().check({ resorts: ['auron'] }); assert.equal(s.asked, 1);
});
test('recheck: a corrected copy is checked anew', async () => {
  const { s, scout } = setup(); s.body = '<p>48 €</p>';
  const a = await scout().check({ resorts: ['auron'], lang: 'zh' });
  assert.match(a.text, /对不上 1/); assert.match(a.text, /https:\/\/shop\.example\.com\/prices/);
  s.pages = [{ ...page, values: ['€48.00'], said: ['€48.00'] }]; s.now += 2 * HOUR;
  assert.equal((await scout().check({ resorts: ['auron'], lang: 'zh' })).resorts[0]!.checked.same.length, 1);
});
test('recheck: without a proper list of pages it takes its own; the signal stops it, and the next one starts', async () => {
  const { s, scout } = setup([{ url: 'nonsense' }]);
  const a = await scout().check({ resorts: ['auron'] }), c = a.resorts[0]!.checked;
  assert.equal(c.changed.length + c.gone.length + c.same.length + c.unread.length + c.unsure.length, pagesOf('auron', 'en', new Date(T)).length);
  const stop = new AbortController(); stop.abort(); s.now += 25 * HOUR;
  await assert.rejects(scout(stop.signal).check({ resorts: ['auron'] }));
  assert.equal((await scout().check({ resorts: ['auron'] })).resorts.length, 1);
});
test('recheck: a website that refuses all its pages is said once, and long lists are cut', () => {
  const f = (i: number) => ({ what: [`Shop ${i}`], url: `https://shop.example.com/${i}`, reason: 'refused' as const, values: [], why: 'refuses' });
  const many = Array.from({ length: 41 }, (_, i) => f(i)), text = checkedText('Auron', { at: new Date(T).toISOString(), changed: [], gone: [], unsure: [], unread: many, same: many }, 'en');
  assert.equal(text.match(/https:/g)!.length, 1); assert.match(text, /Shop 5 and 35 more: refuses/); assert.match(text, /Shop 11 and 29 more/);
});
