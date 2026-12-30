import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copied, viewOf } from '../src/copied.ts';
import { passes } from '../src/passes.ts';
import { RESORTS } from '../src/resorts.ts';
import { services } from '../src/services.ts';
import { transit } from '../src/transit.ts';

const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;

test('copied: read from the file, it says the same as the code at that moment', () => {
  const built = new Date('2026-12-30T14:17:00Z');
  for (const r of RESORTS) {
    const body = plain(copied(r.id, 'zh', built));
    // After the build, before and after midnight and noon in Paris.
    for (const t of ['2026-12-30T14:18:00Z', '2026-12-30T22:59:00Z', '2026-12-30T23:00:00Z', '2026-12-31T10:59:00Z', '2026-12-31T11:00:00Z', '2026-12-31T22:59:00Z']) {
      const now = new Date(t), { from: _, ...view } = viewOf(body, now)!;
      assert.deepEqual(view, plain({ transit: transit(r.id, 'zh', now), pass: passes(r.id, 'zh', now), services: services(r.id, 'zh', now) }), `${r.id} ${t}`);
    }
  }
});
test('copied: summer time, and the day the clocks change', () => {
  assert.deepEqual(copied('isola-2000', 'zh', new Date('2027-03-27T12:00:00Z')).views.map((v) => v.from), ['2027-03-26T23:00:00.000Z', '2027-03-27T11:00:00.000Z', '2027-03-27T23:00:00.000Z', '2027-03-28T10:00:00.000Z']);
});
test('copied: a file from a job that stopped, or something else, is not used', () => {
  const body = plain(copied('isola-2000', 'zh', new Date('2026-12-30T14:17:00Z')));
  assert.equal(viewOf(body, new Date('2026-12-31T23:00:00Z')), null);
  assert.equal(viewOf(body, new Date('2026-12-29T12:00:00Z')), null);
  for (const x of [null, 'x', {}, { views: [] }]) assert.equal(viewOf(x), null);
});
