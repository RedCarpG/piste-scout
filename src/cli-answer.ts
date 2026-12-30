import { join } from 'node:path';
import { createScout } from './answer.ts';
import type { Answer, DayQuestion, Question, Shown, Wanted } from './answer.ts';
import type { DayFacts } from './day.ts';
import { loadCalendar } from './calendar.ts';
import { report } from './report.ts';
import { RESORTS } from './resorts.ts';
import { fileStore } from './store.ts';
import { loadTerrain } from './terrain.ts';
import type { Resort, Snapshot } from './types.ts';

type Read = (r: Resort) => Promise<Snapshot>;
/** src/answer.ts on the command line, with the terrain and the cache that the other commands use. */
const scoutFor = (home: string, snapshot: Read) => createScout({
  store: fileStore(join(home, 'cache')), max: RESORTS.length,
  report: async (id, rider, lang) => { const r = RESORTS.find((x) => x.id === id)!; return report(r, await snapshot(r), await loadTerrain(id), await loadCalendar(), rider, lang); },
});
export const answerCommand = (q: Question, home: string, snapshot: Read): Promise<Answer> => scoutFor(home, snapshot).ask(q);
export const linkCommand = (q: Wanted, home: string, snapshot: Read): Promise<Shown> => scoutFor(home, snapshot).locate(q);
export const dayCommand = (q: DayQuestion, home: string, snapshot: Read): Promise<DayFacts & { text: string }> => scoutFor(home, snapshot).day(q);
