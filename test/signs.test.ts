import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { RESORTS } from '../src/resorts.ts';
import { services } from '../src/services.ts';

test('signs: every kind of activity has a sign on the page', async () => {
  const css = await readFile(new URL('../web/style.css', import.meta.url), 'utf8');
  for (const kind of new Set(RESORTS.flatMap((r) => services(r.id, 'en')!.activities.map((x) => x.kind)))) assert.ok(kind === 'sledging' || new RegExp(`\\.board\\.do-${kind}[ ,]`).test(css), kind);
});
