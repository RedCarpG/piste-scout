import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ask, check, compare, isList, judge, type Page, pagesOf, valuesIn, wordsOf } from '../src/check.ts';
import { RESORTS } from '../src/resorts.ts';

const now = new Date('2026-12-30T12:00:00Z'), PDF = new TextEncoder().encode('%PDF-1.7 one');
const web = (pages: Record<string, () => Response | Promise<Response>>) => (async (url: URL | string) => (pages[String(url)] ?? (() => new Response('', { status: 404 })))()) as typeof fetch;
const html = (body: string) => () => new Response(`<html><head><title>Forfaits</title><script>"99 €"</script></head><body>${body}</body></html>`);
const page = (url: string, more: Partial<Page> = {}): Page => ({ url, what: ['雪票'], values: ['04-18', '08:30', '€49.00'], said: ['04-18', '08:30', '€49.00'], ...more });

test('check: prices, times and days are read the same in French, English and Chinese', () => {
  const same = ['04-18', '08:30', '€46.40'];
  for (const t of ['Tous les jours dès 8h30 jusqu’au 18 avril 2027, 46,40 €', 'Daily from 8:30 am until April 18th, €46.40', '每天 8:30 起，到 4 月 18 日，46.40\u00a0€', '08h30 – 18/04/2027 : 46 ,40&'.replace('&', '€')]) assert.deepEqual([...valuesIn(t)].sort(), same, t);
  assert.deepEqual([...valuesIn('9h à 17h, 1er mars, 3 pm')].sort(), ['03-01', '09:00', '15:00', '17:00']);
  assert.deepEqual([...valuesIn('75\u2060–\u2060104\u00a0€')], [], 'a price between two ends moves from day to day');
  assert.deepEqual([...valuesIn('2026-2027, 1.234, 12:345')], []);
});
test('check: every resort has pages, all of them public', () => {
  for (const r of RESORTS) {
    const pages = pagesOf(r.id, 'en', now);
    assert.ok(pages.length > 1, r.id);
    for (const p of pages) assert.match(p.url, /^https:\/\/[a-z\d.-]+\.[a-z]+(\/|$)/i);
  }
});
test('check: words in both languages', () => {
  const got = (lang: 'en' | 'zh') => compare([page('https://a.example.com/')], new Map([['https://a.example.com/', { kind: 'page', values: new Set<string>() }]]), lang, now).changed[0]!.why;
  assert.equal(got('en'), 'No longer on the page: 18 April, 08:30, 49\u00a0€');
  assert.equal(got('zh'), '页面上不再有：4 月 18 日、08:30、49\u00a0€');
});
test('check: the prices of later periods are asked for too', () => {
  const list = pagesOf('serre-chevalier', 'zh', now).find((p) => p.what.includes('雪票票价'))!;
  for (const v of ['€68.00', '€54.50', '03-26', '04-04']) assert.ok(list.values.includes(v), v);
});
test('check: the same, changed, gone, not read and nothing to compare', async () => {
  const at = 'https://a.example.com/', pages = [page(`${at}same`), page(`${at}price`), page(`${at}gone`), page(`${at}refused`), page(`${at}empty`, { said: [] }), page(`${at}old.pdf`, { hash: 'x' }), page(`${at}broken`), page(`${at}home`)];
  const fetcher = web({
    [`${at}same`]: html('<b>49</b><sup>,00</sup> €, 8h30, 18 avril'), [`${at}price`]: html('52 €, 8h30, 18 avril'), [`${at}refused`]: () => new Response('', { status: 403 }),
    [`${at}empty`]: html('Bienvenue'), [`${at}old.pdf`]: () => new Response(PDF), [`${at}broken`]: () => Promise.reject(new TypeError('fetch failed')),
    [`${at}home`]: () => new Response(null, { status: 301, headers: { location: '/' } }), [at]: html('Bienvenue'),
  }), got = await check(pages, { fetcher, now, lang: 'zh', pause: 0 });
  const urls = (k: 'changed' | 'gone' | 'unread' | 'same' | 'unsure') => got[k].map((f) => f.url.slice(at.length));
  assert.deepEqual({ changed: urls('changed'), gone: urls('gone'), unread: urls('unread'), same: urls('same'), unsure: urls('unsure') }, { changed: ['price', 'old.pdf'], gone: ['gone', 'home'], unread: ['refused', 'broken'], same: ['same'], unsure: ['empty'] });
  assert.deepEqual(got.changed[0], { what: ['雪票'], url: `${at}price`, reason: 'lost', values: ['€49.00'], why: '页面上不再有：49\u00a0€' });
});
test('check: a day that is over may go, and what we no longer say is not looked for', () => {
  const p = page('https://a.example.com/', { values: ['12-28', '€49.00'], said: ['12-28', '€49.00', '€52.00'] });
  assert.equal(judge(p, { kind: 'page', values: new Set(['€49.00']) }, now).kind, 'same');
  assert.equal(judge(page('https://a.example.com/', { said: ['link tarifs-26-27.pdf'] }), { kind: 'page', values: new Set(['link tarifs-27-28.pdf']) }, now).kind, 'changed');
  assert.equal(judge(page('https://a.example.com/', { said: ['link tarifs-26-27.pdf'] }), { kind: 'page', values: new Set(['link tarifs-26-27.pdf']) }, now).kind, 'unsure');
  assert.deepEqual(['link tarifs-hiver.pdf', 'link tarifs-cham-ete2026.pdf', 'link cgv.pdf'].map(isList), [true, false, false]);
});
test('check: stays on public websites, stops when told, and takes no huge answers', async () => {
  const start = 'https://a.example.com/x', to = (location: string) => web({ [start]: () => new Response(null, { status: 302, headers: { location } }) });
  for (const bad of ['http://a.example.com/', 'https://127.0.0.1/', 'https://localhost/', 'https://[::1]/', 'https://2130706433/', 'https://nas.local/', 'https://a.example.com:8443/', 'file:///etc/passwd', '/x']) assert.equal((await ask(start, to(bad))).kind, 'unread', bad);
  assert.equal((await ask(start, web({ [start]: () => new Response(new Uint8Array(10_000_001)) }))).kind, 'unread');
  const stop = new AbortController();
  stop.abort();
  await assert.rejects(check([page(start)], { fetcher: web({}), now, signal: stop.signal }));
});
test('check: only what a reader sees, and a broken page takes no time', () => {
  assert.equal(wordsOf('<p>Hiver<!-- 99 € > --><SCRIPT>"98 €"</SCRIPT> <b title="x">49&nbsp;&euro;</b>&#33;</p>'), 'Hiver 49 € !');
  for (const x of ['<!-- ', '<script>', '<', '<title', 'href="', '1 ', '&#1']) {
    const start = performance.now(), text = x.repeat(100_000);
    valuesIn(wordsOf(text));
    assert.ok(performance.now() - start < 1000, x);
  }
});
test('check: a page that leaves something out only once has not changed', async () => {
  const url = 'https://a.example.com/x', answers = ['49 €', '8h30, 18 avril'], fetcher = web({ [url]: () => html(answers.shift()!)() });
  assert.equal((await check([page(url)], { fetcher, now, pause: 0 })).same.length, 1);
  assert.equal(answers.length, 0);
});
