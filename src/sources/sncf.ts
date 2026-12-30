import type { StationDay, Trains } from '../types.ts';

/** The timetable of the French railways is one large file, so the job that builds the public website takes out the stations of the map (scripts/trains.ts), and everyone reads this. */
export const TRAINS = 'https://redcarpg.github.io/piste-scout/status/trains.json';

/** Only the asked `stations`, or all. */
export function parse(body: unknown, stations?: string[]): { data: Trains; reportedAt: string | null } {
  const b = body as { at?: unknown; stations?: Record<string, StationDay[]> } | null;
  if (typeof b?.at !== 'number' || !b.stations || typeof b.stations !== 'object') throw new Error('unexpected format');
  return { data: { stations: stations ? Object.fromEntries(Object.entries(b.stations).filter(([k]) => stations.includes(k))) : b.stations }, reportedAt: new Date(b.at).toISOString() };
}
