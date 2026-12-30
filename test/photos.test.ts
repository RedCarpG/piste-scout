import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHOTOS, photos } from '../src/photos.ts';
import { places } from '../src/places.ts';
import { RESORTS } from '../src/resorts.ts';
import { services } from '../src/services.ts';
import { loadTerrain } from '../src/terrain.ts';
import { transit } from '../src/transit.ts';

test('photos: each belongs to exactly one place that the page can show', async () => {
  assert.deepEqual(Object.keys(PHOTOS).filter((id) => !RESORTS.some((r) => r.id === id)), []);
  for (const r of RESORTS) {
    const terrain = await loadTerrain(r.id), names = new Map(terrain.lifts.map((l) => [l.id, l.name]));
    const spots = [...r.entrances.map((e) => `@${e.name}`), ...(services(r.id, 'en')?.activities ?? []).map((x) => `!${x.name}`), ...(transit(r.id, 'en')?.halts ?? []).map((h) => `#${h.name}`), ...places(r, terrain).flatMap((p) => (p.station ? [`${names.get(p.station.lift)}/${p.station.end}`] : []))];
    for (const [spot] of PHOTOS[r.id] ?? []) assert.equal(spots.filter((s) => s === spot).length, 1, `${r.id}: ${spot}`);
    assert.equal(Object.keys(photos(r.id)).length, PHOTOS[r.id]?.length ?? 0, `${r.id}: a place has two photos`);
  }
});
test('photos: every one names its author and its licence, and stays on Wikimedia Commons', () => {
  for (const r of RESORTS) for (const p of Object.values(photos(r.id))) {
    assert.ok(p.author && p.year > 2000 && p.licence, p.page);
    assert.match(p.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^ ?#]+$/);
    assert.match(p.src, /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:Redirect\/file\/[^ ?#]+\?width=960$/);
    assert.ok(p.terms?.startsWith('https://creativecommons.org/') || p.licence === 'Public domain', p.page);
  }
});
