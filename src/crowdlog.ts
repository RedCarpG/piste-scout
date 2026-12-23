import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Crowd, CrowdLevel } from './crowd.ts';

export interface CrowdNote { at: string; resort: string; date: string; actual: CrowdLevel; estimate: Crowd }
export const LEVELS: CrowdLevel[] = ['quiet', 'medium', 'busy', 'peak'];

/** What it was really like, next to what was estimated, to correct the points later. */
export async function logCrowd(home: string, note: CrowdNote): Promise<void> {
  await mkdir(home, { recursive: true });
  await appendFile(join(home, 'crowd-log.jsonl'), JSON.stringify(note) + '\n');
}

/** The last note for each resort and day. */
export async function crowdNotes(home: string): Promise<CrowdNote[]> {
  const text = await readFile(join(home, 'crowd-log.jsonl'), 'utf8').catch(() => '');
  const out = new Map<string, CrowdNote>();
  for (const line of text.split('\n')) {
    try { const n = JSON.parse(line) as CrowdNote; out.set(`${n.resort} ${n.date}`, n); } catch { /* empty or cut-off line */ }
  }
  return [...out.values()];
}
