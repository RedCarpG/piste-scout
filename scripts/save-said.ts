// Remembers in src/said.ts what the official pages behind the hand-copied data say now, for `piste-scout check` to compare with. Run it only after comparing them by hand.
// Usage: node scripts/save-said.ts [resort ...]. Needs no installed packages.
import { writeFile } from 'node:fs/promises';
import { askAll, isList, type Page, pagesOf, type Said } from '../src/check.ts';
import { RESORTS } from '../src/resorts.ts';
import { SAID } from '../src/said.ts';

const known = RESORTS.map((r) => r.id), ids = process.argv.slice(2), unknown = ids.filter((x) => !known.includes(x));
if (unknown.length) { console.error(`No such resort: ${unknown.join(', ')}. Known: ${known.join(', ')}`); process.exit(2); }

/** A page that several resorts share is asked once, for the values of all of them. */
const all = new Map<string, Page>();
for (const id of known) for (const p of pagesOf(id)) { const old = all.get(p.url); all.set(p.url, old ? { ...old, values: [...new Set([...old.values, ...p.values])] } : p); }
const asked = new Set((ids.length ? ids : known).flatMap((id) => pagesOf(id).map((p) => p.url))), urls = [...asked].map((url) => ({ url }));
// Asked twice: what a page says only now and then would look like a change later.
const first = await askAll(urls), answers = await askAll(urls);
for (const [url, b] of answers) {
  const a = first.get(url)!;
  if (a.kind === 'page' && b.kind === 'page') answers.set(url, { kind: 'page', values: new Set([...a.values].filter((v) => b.values.has(v))) });
  else if (a.kind === 'file' && b.kind === 'file' && a.hash !== b.hash) answers.set(url, { kind: 'page', values: new Set() });
}

// What stands on every page of a website, such as the opening hours of the tourist office at the foot, says nothing about one of them.
const everywhere = new Map<string, Set<string>>();
for (const [host, some] of Map.groupBy(asked, (url) => new URL(url).host)) {
  const read = some.map((url) => answers.get(url)!).filter((a) => a.kind === 'page').map((a) => a.values);
  if (read.length > 3) everywhere.set(host, read.reduce((a, b) => new Set([...a].filter((v) => b.has(v)))));
}

const next: Record<string, Said> = {};
for (const [url, p] of all) {
  const a = answers.get(url), old = SAID[url];
  if (a?.kind === 'file') next[url] = { hash: a.hash };
  else if (a?.kind === 'page') next[url] = { said: [...a.values].filter((v) => (p.values.includes(v) || isList(v)) && !everywhere.get(new URL(url).host)?.has(v)).sort() };
  else {
    if (old) next[url] = old;
    if (a) console.log(`Not read, ${old ? 'kept as it was' : 'nothing saved'} (${a.reason}): ${url}`);
  }
}
const rows = Object.keys(next).sort().map((url) => `  ${JSON.stringify(url)}: ${JSON.stringify(next[url])},`);
await writeFile(new URL('../src/said.ts', import.meta.url), `// Written by scripts/save-said.ts, not by hand: what the official pages said when they were last compared with our copy.\nimport type { Said } from './check.ts';\n\nexport const SAID: Record<string, Said> = {\n${rows.join('\n')}\n};\n`);
console.log(`src/said.ts: ${asked.size} pages asked, ${rows.length} known`);
