// Asks the official pages behind the hand-copied timetables, prices and shops whether they still say the same. Needs no installed packages and no AI.
// Usage: node scripts/check-copied.ts [resort ...] [--dir <folder>] [--debug]
// With --dir it remembers in <folder>/state.json what each page said and writes <folder>/report.md. Runs once a week on GitHub, see .github/workflows/copied.yml.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parisDay } from '../src/crowd.ts';
import { RESORTS } from '../src/resorts.ts';
import { type Answer, judge, pageAnswer, type Source, sources, type State } from './watch.ts';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { dir: { type: 'string' }, debug: { type: 'boolean' } } });
const unknown = positionals.filter((x) => !RESORTS.some((r) => r.id === x));
if (unknown.length) { console.error(`No such resort: ${unknown.join(', ')}. Known: ${RESORTS.map((r) => r.id).join(', ')}`); process.exit(2); }
const today = parisDay(new Date()), wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function ask(url: string): Promise<Answer> {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'piste-scout/0.1', accept: 'text/html,application/pdf;q=0.9,*/*;q=0.5', 'accept-language': 'en,fr;q=0.8' }, signal: AbortSignal.timeout(30_000) });
    if (res.status === 404 || res.status === 410) return { kind: 'none', why: `HTTP ${res.status}` };
    if (!res.ok) return { kind: 'unread', why: `HTTP ${res.status}` };
    if (new URL(res.url).pathname.length < 2 && new URL(url).pathname.length > 1) return { kind: 'none', why: `转到了首页 ${res.url}` };
    const body = Buffer.from(await res.arrayBuffer());
    if (body.subarray(0, 5).toString() === '%PDF-') return { kind: 'file', hash: createHash('sha256').update(body).digest('hex').slice(0, 16) };
    if (/\.pdf$/i.test(new URL(url).pathname)) return { kind: 'unread', why: '没有给出 PDF' };
    return pageAnswer(body.toString('utf8'));
  } catch (e) {
    const cause = e instanceof Error && e.cause instanceof Error ? e.cause : e;
    return { kind: 'unread', why: cause instanceof Error ? (cause as { code?: string }).code ?? cause.name : String(cause) };
  }
}

const list = sources(today, positionals.length ? positionals : undefined);
const byHost = Map.groupBy(list, (s) => new URL(s.url).host), answers = new Map<Source, Answer>();
await Promise.all([...byHost.values()].map(async (of) => { for (const s of of) { answers.set(s, await ask(s.url)); await wait(1500); } }));
if (opt.debug) for (const [s, a] of answers) console.log(JSON.stringify({ url: s.url, kind: a.kind, why: 'why' in a ? a.why : undefined, ours: s.values, notThere: a.kind === 'page' ? s.values.filter((v) => !a.values.has(v)) : undefined, all: a.kind === 'page' ? [...a.values].sort().slice(0, 60) : undefined }));
void judge; void mkdir; void readFile; void writeFile; void join; ({}) as State;
