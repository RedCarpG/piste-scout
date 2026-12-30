import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Snapshot } from './types.ts';

/** One file per resort and day, one JSON snapshot per line. */
export async function latest(dir: string, resort: string): Promise<Snapshot | undefined> {
  const names = await readdir(join(dir, resort)).catch(() => [] as string[]);
  const file = names.filter((n) => n.endsWith('.jsonl')).sort().at(-1);
  if (!file) return;
  for (const line of (await readFile(join(dir, resort, file), 'utf8')).trimEnd().split('\n').reverse()) {
    try { return (JSON.parse(line) as { snapshot: Snapshot }).snapshot; } catch { /* a write that was cut short */ }
  }
}

const content = (s: Snapshot) => JSON.stringify(s, (k, v: unknown) => (k === 'readAt' ? undefined : v));

/** Returns false when nothing but the time of reading changed since the last line. Timetables are left out: they are long, and say nothing about how a day was. */
export async function append(dir: string, { trains: _, ...s }: Snapshot, now = new Date()): Promise<boolean> {
  const last = await latest(dir, s.resort);
  if (last && content(last) === content(s)) return false;
  await mkdir(join(dir, s.resort), { recursive: true });
  const at = now.toISOString();
  await appendFile(join(dir, s.resort, `${at.slice(0, 10)}.jsonl`), JSON.stringify({ at, snapshot: s }) + '\n');
  return true;
}
