import { join } from 'node:path';
import { createScout } from './answer.ts';
import type { Answer, Question } from './answer.ts';
import { loadCalendar } from './calendar.ts';
import { report } from './report.ts';
import { RESORTS } from './resorts.ts';
import { fileStore } from './store.ts';
import { loadTerrain } from './terrain.ts';
import type { Resort, Snapshot } from './types.ts';

/** The questions of src/answer.ts on the command line, with the terrain and the cache that the other commands use. */
export async function answerCommand(q: Question, home: string, snapshot: (r: Resort) => Promise<Snapshot>): Promise<Answer> {
  const scout = createScout({
    store: fileStore(join(home, 'cache')), max: RESORTS.length,
    report: async (id, rider, lang) => { const r = RESORTS.find((x) => x.id === id)!; return report(r, await snapshot(r), await loadTerrain(id), await loadCalendar(), rider, lang); },
  });
  return scout.ask(q);
}
