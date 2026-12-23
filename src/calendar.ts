import { readFile } from 'node:fs/promises';
import type { Calendar } from './crowd.ts';

export async function loadCalendar(): Promise<Calendar> {
  return JSON.parse(await readFile(new URL('../data/school-holidays.json', import.meta.url), 'utf8')) as Calendar;
}
