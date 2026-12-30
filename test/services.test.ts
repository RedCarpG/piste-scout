import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expired, GOOD_FOR, SEASON_END } from '../src/fresh.ts';
import { passes } from '../src/passes.ts';
import { RESORTS } from '../src/resorts.ts';
import { services } from '../src/services.ts';
import { transit } from '../src/transit.ts';

/** Kilometres from the middle of the resort to its farthest entry, where that is more than 5: a long valley, a town far below its summit, villages spread out. */
const FAR: Record<string, number> = { 'serre-chevalier': 12, 'aiguille-du-midi': 6, 'tignes': 6, 'val-d-isere': 6, 'les-arcs': 7, 'la-plagne': 7 };
const at = (date: string) => new Date(`${date}T09:00:00Z`);

test('services: every entry has words in both languages, a secure link, and a place in its own valley or none', () => {
  for (const r of RESORTS) {
    const zh = services(r.id, 'zh', at('2027-01-05')), en = services(r.id, 'en', at('2027-01-05'));
    if (!zh || !en) { assert.equal(zh, en); continue; }
    for (const k of ['rental', 'activities'] as const) for (const [i, x] of en[k].entries()) {
      assert.ok(x.name && x.text && zh[k][i]!.name && zh[k][i]!.text !== x.text, x.name);
      assert.match(x.url, /^https:\/\//);
      assert.doesNotMatch(x.text + zh[k][i]!.text, /€/, 'prices are not copied');
      if (x.at) assert.ok(Math.hypot((x.at[0] - r.lon) * 79, (x.at[1] - r.lat) * 111) < (FAR[r.id] ?? 5), x.name)
    }
  }
  const s = services('isola-2000', 'en')!;
  assert.ok(s.rental.length === 15 && s.activities.some((x) => x.kind === 'sledging'));
  assert.match(services('auron', 'en')!.rental[0]!.text, /^Central square\. Daily 8:30–18:00, until 13 April\. Also touring skis, snowshoes and sledges$/);
  assert.match(services('serre-chevalier', 'zh')!.rental[0]!.text, /官网没写营业时间。也租越野滑雪板、雪鞋、雪橇和雪地滑板车$/);
  for (const r of RESORTS) assert.ok(services(r.id, 'en'), `${r.id} has been looked at`);
  assert.equal(services('nowhere', 'en'), null);
  assert.match(services('balme', 'en')!.rentalNote!, /Argentière/);
});
test('fresh: good on the last day, out of date on the next, and after the season', () => {
  assert.equal(GOOD_FOR.pass, 30);
  assert.equal(expired('2027-01-01', 'pass', at('2027-01-31')), false);
  assert.equal(expired('2027-01-01', 'pass', at('2027-02-01')), true);
  assert.equal(expired(SEASON_END, 'pass', at(SEASON_END)), false);
  assert.equal(expired(SEASON_END, 'pass', at('2027-05-03')), true);
});
test('fresh: buses, passes and services all say whether they are out of date', () => {
  const all = (d: string) => [transit('isola-2000', 'en', at(d)), passes('isola-2000', 'en', at(d)), services('isola-2000', 'en', at(d))].map((x) => x!.expired);
  assert.deepEqual(all('2026-12-31'), [false, false, false]);
  assert.deepEqual(all('2027-04-01'), [true, true, true]);
});
