import { readFile } from 'node:fs/promises';
import type { Hour, Resort, Zone } from './types.ts';

export type CrowdLevel = 'quiet' | 'medium' | 'busy' | 'peak';
export type CrowdReason =
  | { code: 'zones'; zones: Zone[] }
  | { code: 'newYearWeek' | 'christmasWeek' | 'weekend' | 'publicHoliday' | 'changeover' | 'dayTrips' | 'workday' | 'badWeather' | 'noCalendar' | 'noWeather' }
  | { code: 'freshSnow'; cm: number }
  | { code: 'fewLifts'; open: number; total: number };
export interface Crowd { date: string; level: CrowdLevel; score: number; reasons: CrowdReason[] }
export interface Calendar { from: string; to: string; holidays: { zone: string; name: string; from: string; back: string }[] }

export async function loadCalendar(): Promise<Calendar> {
  return JSON.parse(await readFile(new URL('../data/school-holidays.json', import.meta.url), 'utf8')) as Calendar;
}

const utc = (date: string) => new Date(`${date}T12:00:00Z`);
export const addDays = (date: string, n: number) => new Date(utc(date).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const parisDay = (now = new Date()) => now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

function easterMonday(y: number): string { // Gregorian computus
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return addDays(`${y}-0${Math.floor(n / 31)}-${String((n % 31) + 1).padStart(2, '0')}`, 1);
}
const isPublicHoliday = (date: string) => ['01-01', '05-01', '05-08', '12-25'].includes(date.slice(5)) || date === easterMonday(+date.slice(0, 4));

export interface CrowdInput { calendar: Calendar; hours?: Hour[]; lifts?: { open: number; total: number } }

/**
 * A rough guess in four steps, never a head count: no public source gives queue lengths. The points are
 * provisional, based on published advice and bed occupancy in French ski holidays, not on counts of skiers.
 */
export function crowd(r: Pick<Resort, 'zone' | 'dayTrips'>, date: string, { calendar, hours, lifts }: CrowdInput): Crowd {
  const reasons: CrowdReason[] = [];
  let score = 0;
  const add = (points: number, reason: CrowdReason) => { score += points; reasons.push(reason); };
  const dow = utc(date).getUTCDay(), weekend = dow === 0 || dow === 6, off = isPublicHoliday(date);
  const known = date >= calendar.from && date < calendar.to;
  const zones = [...new Set(calendar.holidays.filter((h) => date >= h.from && date < h.back).map((h) => h.zone as Zone))].sort();

  if (zones.length) {
    add((zones.length > 1 ? 4 : 2) + (zones.includes(r.zone) ? 1 : 0), { code: 'zones', zones });
    // Weeks run from Saturday. Beds in French resorts were 76% full in Christmas week 2025 and 93% in New Year week (ANMSM / G2A).
    if (zones.length === 3 && ['12', '01'].includes(date.slice(5, 7))) {
      const start = addDays(date, -((dow + 1) % 7)), end = addDays(start, 6);
      if (end.slice(5) >= '01-01' && end.slice(5) <= '01-07') add(1, { code: 'newYearWeek' });
      else add(-1, { code: 'christmasWeek' });
    }
    // Weekly guests leave and arrive on Saturday, so the pistes empty while the roads fill up.
    if (r.dayTrips && (weekend || off)) add(1, { code: 'dayTrips' });
    else if (dow === 6) add(-1, { code: 'changeover' });
  } else if (weekend || off) add(2, { code: off ? 'publicHoliday' : 'weekend' });
  else if (known) reasons.push({ code: 'workday' });
  if (!known) reasons.push({ code: 'noCalendar' });

  const span = (from: string, to: string) => (hours ?? []).filter((h) => h.time >= from && h.time < to);
  const day = span(`${date}T09`, `${date}T17`);
  if (day.length) {
    const cm = Math.round(span(`${addDays(date, -1)}T17`, `${date}T09`).reduce((s, h) => s + (h.snowfallCm ?? 0), 0));
    const gust = Math.max(...day.map((h) => h.gustKmh ?? 0)), rain = day.reduce((s, h) => s + (h.rainMm ?? 0), 0);
    if (gust >= 70 || rain >= 2) add(-1, { code: 'badWeather' });
    else if (cm >= 10) add(1, { code: 'freshSnow', cm });
  } else reasons.push({ code: 'noWeather' });
  if (lifts && lifts.total > 0 && lifts.open > 0 && lifts.open / lifts.total < 0.6) add(1, { code: 'fewLifts', ...lifts });

  return { date, score, reasons, level: score >= 6 ? 'peak' : score >= 4 ? 'busy' : score >= 2 ? 'medium' : 'quiet' };
}
