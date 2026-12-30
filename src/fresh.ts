import { addDays, parisDay } from './crowd.ts';

/**
 * How many days after it was checked something copied by hand still counts as today's. Provisional: prices move by part of the season,
 * timetables may be changed during it, and the shops and what else there is to do hardly move, though their hours do.
 */
export const GOOD_FOR = { transit: 45, pass: 30, services: 60 };
/** The last day on which any resort here is open: nothing copied for this winter outlives it. */
export const SEASON_END = '2027-05-02';

/** Whether something copied by hand on the day `checked` may be out of date by now. */
export const expired = (checked: string, kind: keyof typeof GOOD_FOR, now = new Date()): boolean => {
  const today = parisDay(now);
  return today > addDays(checked, GOOD_FOR[kind]) || today > SEASON_END;
};
