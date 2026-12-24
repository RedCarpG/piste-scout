import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RESORTS } from '../src/resorts.ts';
import { transit } from '../src/transit.ts';

const at = (iso: string, resort = 'isola-2000') => transit(resort, 'en', new Date(iso))!;
const leaves = (resort: string, date: string) => { const d = at(`${date}T06:00:00Z`, resort).bus!.days[0]!; return { out: d.out.map((t) => t[0]), back: d.back.map((t) => t[0]) }; };

test('transit: the ski bus by kind of day, as in the leaflets', () => {
  assert.deepEqual(leaves('isola-2000', '2027-01-13'), { out: ['06:50'], back: ['16:51'] });
  assert.deepEqual(leaves('isola-2000', '2027-01-15'), { out: ['06:50', '18:00'], back: ['16:51'] });
  assert.deepEqual(leaves('isola-2000', '2027-01-16'), { out: ['06:50', '13:00'], back: ['12:51', '16:51'] });
  assert.deepEqual(leaves('isola-2000', '2027-02-13'), { out: ['06:50', '13:00', '18:00'], back: ['08:31', '12:51', '16:51'] });
  assert.deepEqual(leaves('isola-2000', '2026-12-25'), { out: ['06:50', '13:00'], back: ['16:51'] }, 'a Friday, but a public holiday');
  assert.deepEqual(leaves('auron', '2027-01-16'), { out: ['07:00', '11:00', '14:30'], back: ['11:00', '17:00'] });
  assert.deepEqual(leaves('auron', '2027-03-29'), { out: ['07:00', '14:30'], back: ['11:00', '17:00'] }, 'Easter Monday');
});
test('transit: Valberg only at weekends after 7 March, and nothing outside the season', () => {
  assert.deepEqual(leaves('valberg', '2027-03-05'), { out: ['07:30'], back: ['16:45'] });
  assert.deepEqual(leaves('valberg', '2027-03-10'), { out: [], back: [] });
  assert.deepEqual(leaves('valberg', '2027-03-13'), { out: ['07:30'], back: ['16:45'] });
  assert.deepEqual(leaves('valberg', '2027-03-29'), { out: [], back: [] });
  assert.deepEqual(leaves('isola-2000', '2027-04-19'), { out: [], back: [] });
});
test('transit: booking closes at noon in Paris on the day before', () => {
  const open = (iso: string) => at(iso).bus!.days.slice(0, 3).map((d) => d.bookable);
  assert.deepEqual(open('2027-01-13T10:59:00Z'), [false, true, true]);
  assert.deepEqual(open('2027-01-13T11:00:00Z'), [false, false, true]);
});
test('transit: every resort has stops in its own valley, and line 6 says only what its operator says', () => {
  for (const r of RESORTS) for (const h of at('2027-01-13T06:00:00Z', r.id).halts) assert.ok(Math.hypot((h.at[0] - r.lon) * 79, (h.at[1] - r.lat) * 111) < 14, h.name);
  const six = (iso: string) => at(iso, 'serre-chevalier').halts[0]!.lines.find((l) => l.name === 'Bus 6')!.text;
  assert.match(six('2026-12-24T06:00:00Z'), /every 11 min/);
  assert.doesNotMatch(six('2027-03-20T06:00:00Z'), /every/);
});
