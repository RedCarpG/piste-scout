import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passes } from '../src/passes.ts';
import { RESORTS } from '../src/resorts.ts';

const at = (resort: string, date: string) => passes(resort, 'en', new Date(`${date}T09:00:00Z`))!;

test('passes: every resort has one, with a price for each age group and secure links', () => {
  for (const r of RESORTS) {
    const p = at(r.id, '2026-12-28');
    assert.ok(p.rates, r.id);
    for (const row of p.rates.rows) assert.equal(row.prices.length, p.ages.length, r.id);
    for (const url of [p.shop, p.list, ...p.tips.map((t) => t.url)]) assert.match(url, /^https:\/\//);
  }
});
test('passes: the price follows the part of the season, and none is shown where none was checked', () => {
  const day = (resort: string, date: string) => at(resort, date).rates?.rows[0]!.prices[0];
  assert.equal(day('serre-chevalier', '2027-03-26'), '68');
  assert.equal(at('valberg', '2026-12-28').rates!.to, null, 'its price list names no last day');
  assert.equal(day('serre-chevalier', '2027-03-27'), '54.50');
  assert.equal(day('serre-chevalier', '2027-04-05'), undefined);
  assert.equal(day('balme', '2027-04-10'), undefined);
  assert.equal(day('isola-2000', '2027-07-01'), undefined);
});
test('passes: Les Houches is not on the pass of the rest of the valley', () => {
  assert.equal(at('grands-montets', '2026-12-28').name, at('balme', '2026-12-28').name);
  assert.notEqual(at('les-houches', '2026-12-28').name, at('balme', '2026-12-28').name);
  assert.match(at('balme', '2026-12-28').covers!, /not Les Houches/);
});
