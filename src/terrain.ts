import { readFile } from 'node:fs/promises';
import type { TerrainFile } from './types.ts';

export async function loadTerrain(resort: string): Promise<TerrainFile> {
  return JSON.parse(await readFile(new URL(`../data/terrain/${resort}.json`, import.meta.url), 'utf8')) as TerrainFile;
}
