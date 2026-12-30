// Builds the public website into _site/: the page, the terrain, the code of src/ as plain JavaScript, and today's piste lists.
// Usage: node scripts/build-site.ts. Runs on GitHub, see .github/workflows/site.yml. Needs no installed packages.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { pagesOf } from '../src/check.ts';
import { copied } from '../src/copied.ts';
import { RESORTS } from '../src/resorts.ts';
import { parisDay } from '../src/crowd.ts';
import { parse, url } from '../src/sources/openpiste.ts';
import { parse as parseTrains, TRAINS } from '../src/sources/sncf.ts';
import type { Sourced, Trains } from '../src/types.ts';
import { STATIONS } from '../src/transit.ts';
import { trains } from './trains.ts';

const root = new URL('../', import.meta.url), out = new URL('_site/', root);
await rm(out, { recursive: true, force: true });
await cp(new URL('web/', root), out, { recursive: true });
await cp(new URL('data/terrain/', root), new URL('terrain/', out), { recursive: true });
await cp(new URL('data/school-holidays.json', root), new URL('school-holidays.json', out));

const done = new Set<string>(), todo = ['site.ts'];
for (let name = todo.pop(); name; name = todo.pop()) {
  if (done.has(name)) continue;
  done.add(name);
  const here = new URL(name, new URL('src/', root)), code = stripTypeScriptTypes(await readFile(here, 'utf8'));
  const js = code.replace(/(\bfrom\s+')([^']+)(')/g, (_, a: string, path: string, b: string) => {
    if (!path.startsWith('.')) throw new Error(`${name} needs ${path}, which browsers do not have`);
    todo.push(new URL(path, here).href.slice(new URL('src/', root).href.length));
    return a + path.replace(/\.ts$/, '.js') + b;
  });
  const file = new URL(`lib/${name.replace(/\.ts$/, '.js')}`, out);
  await mkdir(new URL('./', file), { recursive: true });
  await writeFile(file, js);
}
await writeFile(new URL('api.js', out), "import { site } from './lib/site.js';\nconst store = (() => { try { return localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();\nexport const api = site(store, './', (...a) => fetch(...a));\n");

// Browsers keep files for ten minutes, so a reload could mix a new page with old styles. A new version gets new addresses.
const code = (await readdir(out, { recursive: true })).filter((f) => /\.(js|css|html)$/.test(f)).sort(), hash = createHash('sha256');
for (const f of code) hash.update(await readFile(new URL(f, out)));
const version = hash.digest('hex').slice(0, 10);
for (const f of code) {
  const file = new URL(f, out), old = await readFile(file, 'utf8');
  const text = f.endsWith('.js') ? old.replace(/(\bfrom\s+'\.[^']+\.js)(')/g, `$1?v=${version}$2`) : f === 'index.html' ? old.replace(/((?:href|src)="[\w-]+\.(?:js|css))(")/g, `$1?v=${version}$2`) : old;
  if (text !== old) await writeFile(file, text);
}

await mkdir(new URL('status/', out), { recursive: true });
let railway: Sourced<Trains> | undefined;
const saveTrains = async (body: unknown) => {
  railway = { ok: true, source: 'SNCF', url: TRAINS, readAt: new Date().toISOString(), stale: false, ...parseTrains(body) };
  await writeFile(new URL('status/trains.json', out), JSON.stringify(body));
};
try {
  const stations = await trains(STATIONS, parisDay());
  await saveTrains({ at: Date.now(), stations });
  console.log(`trains: ${Object.entries(stations).map(([k, d]) => `${k} ${d[0]!.arrive.length}+${d[0]!.depart.length}`).join(', ')} today`);
} catch (e) {
  // The copy that is online now covers the next days as well.
  const old = await fetch(TRAINS, { signal: AbortSignal.timeout(20_000) }).then(async (r) => (r.ok ? await r.json() as unknown : null)).catch(() => null);
  try { await saveTrains(old); } catch { /* the page says nothing about trains then */ }
  console.log(`trains: not read (${e instanceof Error ? e.message : String(e)})${old ? ', kept the last copy' : ''}`);
}

// Timetables, prices and shops for programs that read them, see src/copied.ts. The page itself has them in its code. `pages`: the official pages to compare them with, see src/check.ts.
await mkdir(new URL('copied/', out), { recursive: true });
for (const r of RESORTS) for (const lang of ['zh', 'en'] as const) await writeFile(new URL(`copied/${r.id}${lang === 'zh' ? '' : `.${lang}`}.json`, out), JSON.stringify({ ...copied(r.id, lang, undefined, railway), pages: pagesOf(r.id, lang) }));

// Places in one valley share a report, which is asked for once.
await Promise.all([...new Map(RESORTS.map((r) => [r.openpiste, r])).values()].map(async (r) => {
  try {
    const res = await fetch(url(r.openpiste), { headers: { 'user-agent': 'piste-scout/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json() as unknown;
    parse(body);
    await writeFile(new URL(`status/${r.openpiste}.json`, out), JSON.stringify({ at: Date.now(), body }));
    console.log(`${r.openpiste}: saved`);
  } catch (e) { console.log(`${r.openpiste}: no piste list from open-piste (${e instanceof Error ? e.message : String(e)}), the page asks LiftRadar`); }
}));
console.log(`${done.size} modules, ${RESORTS.length} resorts`);
