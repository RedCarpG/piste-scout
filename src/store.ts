import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Store } from './site.ts';

/** What was read, kept in a folder: one file for each key. For programs in Node; a browser has localStorage. */
export function fileStore(dir: string): Store {
  const file = (key: string) => join(dir, `${createHash('sha256').update(key).digest('hex').slice(0, 24)}.json`);
  return {
    getItem: (key) => { try { return readFileSync(file(key), 'utf8'); } catch { return null; } },
    setItem: (key, value) => {
      mkdirSync(dir, { recursive: true });
      const part = `${file(key)}.${process.pid}.part`;
      writeFileSync(part, value);
      renameSync(part, file(key));
    },
  };
}
