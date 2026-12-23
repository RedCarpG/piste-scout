// Builds the public website into _site/: the page, the terrain, the code of src/ as plain JavaScript, and today's piste lists.
// Usage: node scripts/build-site.ts. Runs on GitHub, see .github/workflows/site.yml. Needs no installed packages.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { RESORTS } from '../src/resorts.ts';
import { parse, url } from '../src/sources/openpiste.ts';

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

await mkdir(new URL('status/', out), { recursive: true });
await Promise.all(RESORTS.map(async (r) => {
  try {
    const res = await fetch(url(r.openpiste), { headers: { 'user-agent': 'piste-scout/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json() as unknown;
    parse(body);
    await writeFile(new URL(`status/${r.openpiste}.json`, out), JSON.stringify({ at: Date.now(), body }));
    console.log(`${r.id}: saved`);
  } catch (e) { console.log(`${r.id}: no piste list from open-piste (${e instanceof Error ? e.message : String(e)}), the page asks LiftRadar`); }
}));
console.log(`${done.size} modules, ${RESORTS.length} resorts`);
