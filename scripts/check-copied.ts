// Asks the official pages behind the hand-copied timetables, prices and shops whether they still say the same. Needs no installed packages and no AI.
// Usage: node scripts/check-copied.ts [resort ...]          says what changed, what is gone and what could not be read
//        node scripts/check-copied.ts [resort ...] --save   after comparing by hand: remembers in src/said.ts what the pages say now
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { askAll, type Checked, isList, judge, type Page, pagesOf, type Said } from '../src/check.ts';
import { RESORTS } from '../src/resorts.ts';
import { SAID } from '../src/said.ts';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { save: { type: 'boolean' } } });
const known = RESORTS.map((r) => r.id), unknown = positionals.filter((x) => !known.includes(x));
if (unknown.length) { console.error(`No such resort: ${unknown.join(', ')}. Known: ${known.join(', ')}`); process.exit(2); }

const now = new Date(), of = (ids: string[]) => { // A page that several resorts share is asked once.
  const all = new Map<string, Page & { resorts: string[] }>();
  for (const id of ids) for (const p of pagesOf(id, now)) {
    const old = all.get(p.url);
    all.set(p.url, old ? { ...old, resorts: [...old.resorts, id], what: [...new Set([...old.what, ...p.what])], values: [...new Set([...old.values, ...p.values])].sort() } : { ...p, resorts: [id] });
  }
  return [...all.values()];
};
const pages = of(positionals.length ? positionals : known), answers = await askAll(pages, fetch);

const LABELS: [Exclude<keyof Checked, 'at'>, string][] = [['changed', '和我们抄的对不上'], ['gone', '页面没有了'], ['unread', '没读到，不算核对过'], ['unsure', '读到了，但没有能比的数字'], ['same', '没变']];
const found = pages.map((p) => ({ p, ...judge(p, answers.get(p.url)!, now) }));
for (const [kind, label] of LABELS) {
  const rows = found.filter((f) => f.kind === kind);
  if (rows.length) console.log(`\n${label}（${rows.length}）\n${rows.map((f) => `- ${f.p.resorts.join(', ')}：${f.p.what.join('、')}。${f.why}\n  ${f.p.url}`).join('\n')}`);
}

if (opt.save) {
  // What stands on every page of a website, such as the opening hours of the tourist office at the foot, says nothing about one of them.
  const everywhere = new Map<string, Set<string>>();
  for (const [host, some] of Map.groupBy(pages, (p) => new URL(p.url).host)) {
    const read = some.map((p) => answers.get(p.url)!).filter((a) => a.kind === 'page').map((a) => a.values);
    everywhere.set(host, read.length > 3 ? read.reduce((a, b) => new Set([...a].filter((v) => b.has(v)))) : new Set());
  }
  const next: Record<string, Said> = {};
  for (const p of of(known)) {
    const a = answers.get(p.url), common = everywhere.get(new URL(p.url).host), old = SAID[p.url];
    if (a?.kind === 'file') next[p.url] = { hash: a.hash };
    else if (a?.kind === 'page') next[p.url] = { said: [...a.values].filter((v) => (p.values.includes(v) || isList(v)) && !common?.has(v)).sort() };
    else if (old) next[p.url] = old;
  }
  const rows = Object.keys(next).sort().map((url) => `  ${JSON.stringify(url)}: ${JSON.stringify(next[url])},`);
  await writeFile(new URL('../src/said.ts', import.meta.url), `// Written by scripts/check-copied.ts --save, not by hand: what the official pages said when they were last compared with our copy.\nimport type { Said } from './check.ts';\n\nexport const SAID: Record<string, Said> = {\n${rows.join('\n')}\n};\n`);
  console.log(`\nsrc/said.ts: ${rows.length} pages`);
}
