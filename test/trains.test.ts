import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { stationDays, unzip } from '../scripts/trains.ts';
import { copied, viewOf } from '../src/copied.ts';
import { parse } from '../src/sources/sncf.ts';
import { transit } from '../src/transit.ts';

/** Lines as in the published timetable, cut down to a night train, a train of the valley and a coach. */
const FILES: Record<string, string> = {
  'stops.txt': 'stop_id,stop_name,stop_desc\nStopPoint:OCEINTERCITES de nuit-87547000,"Paris, Austerlitz",\nStopPoint:OCEINTERCITES de nuit-87763607,Briançon,\nStopPoint:OCECar TER-87763607,Briançon,\nStopPoint:OCECar TER-87761650,Valence,\n',
  'calendar_dates.txt': 'service_id,date,exception_type\n1,20261230,1\n2,20261231,1\n2,20270101,2\n3,20270301,1\n',
  'trips.txt': 'route_id,service_id,trip_id\nr,1,night\nr,2,coach\nr,3,spring\n',
  'stop_times.txt': ['trip_id,arrival_time,departure_time,stop_id,stop_sequence,stop_headsign,pickup_type,drop_off_type', 'night,32:24:00,32:24:00,StopPoint:OCEINTERCITES de nuit-87763607,9,,1,0', 'night,20:51:00,20:51:00,StopPoint:OCEINTERCITES de nuit-87547000,0,,0,1',
    'coach,22:10:00,22:10:00,StopPoint:OCECar TER-87763607,0,,0,1', 'coach,24:31:00,24:31:00,StopPoint:OCECar TER-87761650,3,,1,0', 'spring,10:00:00,10:00:00,StopPoint:OCECar TER-87763607,1,,1,0', ''].join('\r\n'),
};
const BRIANCON = '87763607', read = () => stationDays((n) => FILES[n]!, [BRIANCON], '2026-12-30', 3);

test('trains: a night train counts on the day it arrives, and says it left the evening before', () => {
  const [today, next, last] = read()[BRIANCON]!;
  assert.deepEqual(today, { date: '2026-12-30', arrive: [], depart: [] }, 'a day without trains stays in the list');
  assert.deepEqual(next!.arrive, [{ time: '08:24', from: 'Paris, Austerlitz', left: '20:51', leftDay: -1, kind: 'night' }]);
  assert.deepEqual(next!.depart, [{ time: '22:10', to: 'Valence', there: '00:31', thereDay: 1, kind: 'coach' }]);
  assert.deepEqual([last!.arrive, last!.depart], [[], []]);
});
test('trains: read from a zip archive', () => {
  const name = Buffer.from('a.txt'), body = deflateRawSync('hello'), local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt16LE(name.length, 26);
  entry.writeUInt16LE(8, 10); entry.writeUInt32LE(body.length, 20); entry.writeUInt16LE(name.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + body.length, 16);
  const file = unzip(Buffer.concat([local, name, body, entry, name, end]));
  assert.equal(file('a.txt'), 'hello');
  assert.throws(() => file('b.txt'), /no b.txt/);
});
test('trains: at the stations only, with a warning once the list is no longer renewed', () => {
  const at = Date.parse('2026-12-30T08:00:00Z'), of = (now: string) => transit('serre-chevalier', 'en', new Date(now), { ok: true, source: 'SNCF', url: '', readAt: '', stale: false, ...parse({ at, stations: read() }) })!.halts;
  const [station, stop] = of('2026-12-31T08:00:00Z');
  assert.ok(station!.trains!.days[0]!.date === '2026-12-31' && !station!.trains!.expired && stop!.trains === null);
  assert.ok(of('2027-01-01T09:00:00Z')[0]!.trains!.expired);
  assert.equal(of('2027-01-03T09:00:00Z')[0]!.trains, null, 'no days left');
  assert.equal(transit('serre-chevalier', 'en')!.halts[0]!.trains, null);
  assert.throws(() => parse({}), /unexpected/);
});
test('trains: in the file for other programs too', () => {
  const now = new Date('2026-12-30T14:00:00Z'), body = copied('serre-chevalier', 'zh', now, { ok: true, source: 'SNCF', url: '', readAt: '', stale: false, ...parse({ at: +now, stations: read() }) });
  assert.equal(viewOf(body, new Date('2026-12-31T08:00:00Z'))!.transit!.halts[0]!.trains!.days[0]!.arrive[0]!.time, '08:24');
});
