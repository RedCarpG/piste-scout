// Takes the trains of a few stations out of the timetable that the French railways publish every day (GTFS). Used by build-site.ts.
import { inflateRawSync } from 'node:zlib';
import { addDays } from '../src/crowd.ts';
import type { StationDay, TrainKind } from '../src/types.ts';

export const TIMETABLE = 'https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip';

/** The text files of a zip archive, by name. */
export function unzip(zip: Buffer): (name: string) => string {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip archive');
  const files = new Map<string, () => string>();
  for (let i = zip.readUInt16LE(end + 10), p = zip.readUInt32LE(end + 16); i > 0; i--) {
    const packed = zip.readUInt16LE(p + 10) === 8, size = zip.readUInt32LE(p + 20), n = zip.readUInt16LE(p + 28), at = zip.readUInt32LE(p + 42);
    files.set(zip.toString('utf8', p + 46, p + 46 + n), () => {
      const from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28), body = zip.subarray(from, from + size);
      return (packed ? inflateRawSync(body) : body).toString('utf8');
    });
    p += 46 + n + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
  }
  return (name) => { const f = files.get(name); if (!f) throw new Error(`no ${name} in the archive`); return f(); };
}

const cells = (line: string) => (line.includes('"') ? [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2]!) : line.split(','));
/** Calls `each` with the named columns of every line. */
function rows(text: string, columns: string[], each: (values: string[]) => void) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), head = cells(lines[0]!), at = columns.map((c) => { const i = head.indexOf(c); if (i < 0) throw new Error(`no column ${c}`); return i; });
  for (let i = 1; i < lines.length; i++) if (lines[i]) { const c = cells(lines[i]!); each(at.map((k) => c[k] ?? '')); }
}

const kindOf = (stop: string): TrainKind => (/OCECar/.test(stop) ? 'coach' : /nuit/i.test(stop) ? 'night' : 'train');
const code = (stop: string) => stop.slice(-8);
/** Hours go on past 24 for a train that runs through the night. */
const nights = (time: string) => Math.floor(+time.slice(0, 2) / 24);
const clock = (time: string) => `${String(+time.slice(0, 2) % 24).padStart(2, '0')}:${time.slice(3, 5)}`;

/** What arrives at and leaves from each station (by its eight-digit code) on `days` days from `from` on. */
export function stationDays(file: (name: string) => string, stations: string[], from: string, days = 8): Record<string, StationDay[]> {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i)), first = addDays(from, -2), last = dates.at(-1)!;
  const out = Object.fromEntries(stations.map((s) => [s, dates.map((date): StationDay => ({ date, arrive: [], depart: [] }))]));
  const names = new Map<string, string>(), runs = new Map<string, string[]>(), service = new Map<string, string>();
  rows(file('stops.txt'), ['stop_id', 'stop_name'], ([id, name]) => { names.set(id!, name!); });
  rows(file('calendar_dates.txt'), ['service_id', 'date', 'exception_type'], ([id, d, type]) => {
    const date = `${d!.slice(0, 4)}-${d!.slice(4, 6)}-${d!.slice(6)}`;
    if (type === '1' && date >= first && date <= last) runs.set(id!, [...(runs.get(id!) ?? []), date]);
  });
  rows(file('trips.txt'), ['trip_id', 'service_id'], ([id, s]) => { if (runs.has(s!)) service.set(id!, s!); });
  interface Stop { stop: string; arr: string; dep: string; seq: number; on: boolean; off: boolean }
  const trips = new Map<string, Stop[]>();
  rows(file('stop_times.txt'), ['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence', 'pickup_type', 'drop_off_type'], ([id, arr, dep, stop, seq, on, off]) => {
    if (!service.has(id!)) return;
    if (!trips.has(id!)) trips.set(id!, []);
    trips.get(id!)!.push({ stop: stop!, arr: arr!, dep: dep!, seq: +seq!, on: on !== '1', off: off !== '1' });
  });
  for (const [id, stops] of trips) {
    if (!stops.some((s) => out[code(s.stop)])) continue;
    stops.sort((a, b) => a.seq - b.seq);
    const a = stops[0]!, z = stops.at(-1)!;
    for (const s of stops) for (const date of out[code(s.stop)] ? runs.get(service.get(id)!)! : []) {
      const on = (time: string) => out[code(s.stop)]!.find((d) => d.date === addDays(date, nights(time))), kind = kindOf(s.stop);
      if (s !== a && s.off) on(s.arr)?.arrive.push({ time: clock(s.arr), from: names.get(a.stop) ?? '', left: clock(a.dep), leftDay: nights(a.dep) - nights(s.arr) || 0, kind });
      if (s !== z && s.on) on(s.dep)?.depart.push({ time: clock(s.dep), to: names.get(z.stop) ?? '', there: clock(z.arr), thereDay: nights(z.arr) - nights(s.dep), kind });
    }
  }
  // A train may be listed twice, once for each part that is coupled to it.
  const tidy = <T extends { time: string }>(xs: T[]) => [...new Map(xs.map((x) => [JSON.stringify(x), x])).values()].sort((x, y) => x.time.localeCompare(y.time));
  for (const all of Object.values(out)) for (const d of all) { d.arrive = tidy(d.arrive); d.depart = tidy(d.depart); }
  return out;
}

export async function trains(stations: string[], today: string) {
  const res = await fetch(TIMETABLE, { headers: { 'user-agent': 'piste-scout/0.1' }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const all = stationDays(unzip(Buffer.from(await res.arrayBuffer())), stations, today);
  if (!Object.values(all).some((days) => days.some((d) => d.arrive.length))) throw new Error('no trains at any of the stations');
  return all;
}
