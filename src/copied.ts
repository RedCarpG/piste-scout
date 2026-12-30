// What was copied by hand (ski buses, passes, shops, activities), and the planned trains, as plain data on the public website, so that a program with an older copy of this code still answers with the newest timetables and prices.
// scripts/build-site.ts writes copied/<resort>.json; whoever reads it takes the view for now, or keeps its own data when there is none.
import { addDays, parisDay } from './crowd.ts';
import { passes } from './passes.ts';
import { services } from './services.ts';
import type { Lang } from './text.ts';
import { transit } from './transit.ts';
import type { Sourced, Trains } from './types.ts';

export interface CopiedView { from: string; transit: ReturnType<typeof transit>; pass: ReturnType<typeof passes>; services: ReturnType<typeof services> }
export interface Copied { at: string; until: string; views: CopiedView[] }

/** The website is built four times a day. A view past this many days would only show that the job has stopped. */
const DAYS = 2;

/** The moment it is `clock` o'clock in Paris on that day. */
function paris(date: string, clock: number): Date {
  const utc = new Date(`${date}T${String(clock).padStart(2, '0')}:00:00Z`);
  const shown = new Date(`${utc.toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).replace(' ', 'T')}Z`);
  return new Date(+utc - (+shown - +utc));
}

/** What is said changes at midnight (the days shown, the price period) and at noon (the ski bus of the next day can no longer be booked), so there is one view for each half day. */
export function copied(resort: string, lang: Lang, now = new Date(), trains?: Sourced<Trains>): Copied {
  const today = parisDay(now), starts = Array.from({ length: DAYS }, (_, i) => addDays(today, i)).flatMap((d) => [paris(d, 0), paris(d, 12)]);
  return {
    at: now.toISOString(), until: paris(addDays(today, DAYS), 0).toISOString(),
    views: starts.map((t) => ({ from: t.toISOString(), transit: transit(resort, lang, t, trains), pass: passes(resort, lang, t), services: services(resort, lang, t) })),
  };
}

/** The view for now, or null when the file is too old, too new or something else. */
export function viewOf(body: unknown, now = new Date()): CopiedView | null {
  const c = body as Partial<Copied> | null;
  if (!c || typeof c !== 'object' || !Array.isArray(c.views) || typeof c.until !== 'string' || !(+now < Date.parse(c.until))) return null;
  return c.views.findLast((v) => Date.parse(v.from) <= +now) ?? null;
}
