#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadCalendar } from './calendar.ts';
import { findResorts, isDay } from './answer.ts';
import { askTwice, compare, pagesOf } from './check.ts';
import type { Checked } from './check.ts';
import { addDays, crowd, parisDay } from './crowd.ts';
import type { CrowdLevel } from './crowd.ts';
import { LEVELS as CROWD_LEVELS, logCrowd } from './crowdlog.ts';
import { compareDays } from './day.ts';
import type { DayFacts } from './day.ts';
import { serve } from './serve.ts';
import { answerCommand, dayCommand, linkCommand } from './cli-answer.ts';
import { SPOTS } from './spots.ts';
import { append, cachedGetter, collect, crowdDays, crowdLevelText, crowdText, latest, loadTerrain, pisteRows, RESORTS } from './index.ts';
import type { About, Discipline, Lang, Level, Resort, Rider, Snapshot, Sourced } from './index.ts';
import { isRunning } from './report.ts';
import { nextDay } from './sky.ts';

const HELP = `piste-scout status [resort ...]        snow, lifts, avalanche bulletin
piste-scout pistes <resort>            pistes open today, with advice for you
piste-scout weather <resort ...>       forecast by day
piste-scout bus <resort ...>           ski bus and stops [--date YYYY-MM-DD for trains]
piste-scout pass <resort ...>          lift pass prices and where to buy
piste-scout rental <resort ...>        shops that rent boards and skis
piste-scout activities <resort ...>    what else there is to do
piste-scout crowd <resort>             how busy the next 7 days may be
piste-scout crowd <resort> --log quiet|medium|busy|peak [--date YYYY-MM-DD]
                                       note how it really was, to correct the estimate later
piste-scout day <resort> --date YYYY-MM-DD
                                       a day you plan: forecast, lifts, ski bus [--pages also asks the
                                       official pages about the bus; --since FILE says what changed since
                                       an earlier --json of this command, kept in that file]
piste-scout check [resort ...]         do the official pages still say the timetables, prices
                                       and shops that were copied from them?
piste-scout link <resort> [place]      address that opens the dashboard at a piste, lift, stop, shop ...
                                       [--kind piste|lift|entrance|stop|rental|activity|camera|pass]
piste-scout serve [--port 8765]        dashboard in your browser

  --discipline snowboard|ski   --level beginner|intermediate|advanced
  --lang en|zh
  --all    also list closed pistes      --json   machine-readable output

Defaults come from ~/.piste-scout/config.json: {"resorts": [...], "discipline": "...", "level": "...", "lang": "..."}
Resorts: ${RESORTS.map((r) => r.id).join(', ')}`;

const DISCIPLINES: Discipline[] = ['snowboard', 'ski'], LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const ANSWERS: About[] = ['weather', 'bus', 'pass', 'rental', 'activities'];
class UsageError extends Error {}
const home = process.env.PISTE_SCOUT_HOME ?? join(homedir(), '.piste-scout');

async function config(): Promise<Record<string, unknown>> {
  let text: string;
  try { text = await readFile(join(home, 'config.json'), 'utf8'); } catch { return {}; }
  try { return JSON.parse(text) as Record<string, unknown>; } catch { throw new UsageError(`${join(home, 'config.json')} is not valid JSON`); }
}

function resort(id: string): Resort {
  const r = RESORTS.find((x) => x.id === id);
  if (!r) throw new UsageError(`Unknown resort "${id}". Known: ${RESORTS.map((x) => x.id).join(', ')}`);
  return r;
}
function choice<T extends string>(name: string, value: unknown, allowed: T[]): T {
  if (!allowed.includes(value as T)) throw new UsageError(`Set --${name} to one of: ${allowed.join(', ')}`);
  return value as T;
}

const history = join(home, 'history');
async function snapshot(r: Resort): Promise<Snapshot> {
  const s = await collect(r, cachedGetter(join(home, 'cache')), await latest(history, r.id));
  await append(history, s);
  return s;
}

const clock = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const origin = (s: Sourced<unknown>) => s.ok
  ? `${s.source}, ${s.reportedAt ? `reported ${clock(s.reportedAt)}` : `read ${clock(s.readAt)}`}${s.stale ? `, OLD: could not refresh (${s.error})` : ''}`
  : `${s.source}: ${s.error}`;
const of = (a: number | null, b: number | null) => (a === null ? 'no report' : `${a}/${b ?? '?'}`);
const cm = (v: number | null) => (v === null ? '?' : `${v} cm`);

function printStatus(r: Resort, s: Snapshot): void {
  console.log(`\n${r.name}  ${r.website}`);
  if (!s.summary.ok) console.log(`  Status     unavailable (${origin(s.summary)})`);
  else if (s.summary.data.state === 'no_report') console.log(`  Status     no report published today, see the website (${origin(s.summary)})`);
  else {
    const d = s.summary.data;
    console.log(`  Status     ${d.state}: lifts ${of(d.liftsOpen, d.liftsTotal)}, pistes ${of(d.pistesOpen, d.pistesTotal)} (${origin(s.summary)})`);
    console.log(`  Snow       top ${cm(d.snowSummitCm)}, base ${cm(d.snowBaseCm)}, last snowfall ${d.lastSnowfall ?? '?'}`);
  }
  if (s.avalanche.ok) {
    const a = s.avalanche.data;
    const bands = a.bands.map((b) => `${b.level}${b.toM ? ` below ${b.toM} m` : ''}${b.fromM ? ` above ${b.fromM} m` : ''}`).join(', ');
    console.log(`  Avalanche  ${a.level}/5 ${a.massif ?? ''}${bands ? `: ${bands}` : ''}${a.validUntil ? `, valid until ${clock(a.validUntil)}` : ''} (${origin(s.avalanche)})`);
  } else console.log(`  Avalanche  unavailable (${origin(s.avalanche)})`);
  if (s.weather.ok) {
    const next = nextDay(s.weather.data);
    const max = (k: 'gustKmh') => next.reduce((m, h) => Math.max(m, h[k] ?? 0), 0);
    const snow = next.reduce((m, h) => m + (h.snowfallCm ?? 0), 0);
    console.log(`  Next 24 h  ${snow.toFixed(0)} cm new snow, gusts to ${max('gustKmh').toFixed(0)} km/h at the top (${origin(s.weather)})`);
  } else console.log(`  Weather    unavailable (${origin(s.weather)})`);
}

const CHECKED: Record<Lang, [Exclude<keyof Checked, 'at'>, string][]> = {
  en: [['changed', 'Differs from our copy'], ['gone', 'Page is gone'], ['unread', 'Could not be read, so not checked'], ['unsure', 'Read, but nothing to compare'], ['same', 'Unchanged']],
  zh: [['changed', '和抄录的对不上'], ['gone', '页面没有了'], ['unread', '没读到，不算核对过'], ['unsure', '读到了，但没有能比的数字'], ['same', '没变']],
};
function printChecked(r: Resort, c: Checked, lang: Lang): void {
  console.log(`\n${r.name}`);
  for (const [kind, label] of CHECKED[lang]) if (c[kind].length) console.log(`  ${label} (${c[kind].length})\n${c[kind].map((f) => `    ${f.what.join(', ')}: ${f.why}\n      ${f.url}`).join('\n')}`);
}

async function main(): Promise<void> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: { discipline: { type: 'string' }, level: { type: 'string' }, all: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
      lang: { type: 'string' }, log: { type: 'string' }, date: { type: 'string' }, kind: { type: 'string' }, since: { type: 'string' }, pages: { type: 'boolean' }, port: { type: 'string' } },
  });
  const [command, ...args] = positionals, c = await config();
  if (v.help || !command) { console.log(HELP); return; }
  const lang = choice<Lang>('lang', v.lang ?? c.lang ?? 'en', ['en', 'zh']);
  if (command === 'status') {
    const ids = args.length ? args : Array.isArray(c.resorts) ? c.resorts.map(String) : RESORTS.map((r) => r.id);
    const rs = ids.map(resort), ss = await Promise.all(rs.map(snapshot));
    if (v.json) console.log(JSON.stringify(ss, null, 2));
    else rs.forEach((r, i) => printStatus(r, ss[i]!));
    if (ss.every((s) => !s.summary.ok)) process.exitCode = 1;
  } else if (command === 'pistes') {
    if (args.length !== 1) throw new UsageError('Name one resort, for example: piste-scout pistes isola-2000');
    const r = resort(args[0]!);
    const rider: Rider = { discipline: choice('discipline', v.discipline ?? c.discipline, DISCIPLINES), level: choice('level', v.level ?? c.level, LEVELS) };
    const s = await snapshot(r), rows = pisteRows(r, s, await loadTerrain(r.id), rider, lang).filter((p) => v.all || isRunning(p.state));
    if (v.json) { console.log(JSON.stringify({ resort: r.id, rider, detail: { ...s.detail, data: undefined }, pistes: rows }, null, 2)); return; }
    if (!s.detail.ok) { console.log(`${r.name}: no list of pistes today, see ${r.website} (${origin(s.detail)})`); return; }
    console.log(`${r.name}, ${rider.level} ${rider.discipline} (${origin(s.detail)})`);
    if (!rows.length) console.log('  No pistes open.');
    for (const p of rows) console.log(`  ${p.verdict.padEnd(8)}${(p.difficulty ?? '?').padEnd(6)}${p.state.padEnd(10)}${p.name}: ${p.reasons.join('; ')}`);
  } else if (command === 'crowd') {
    if (args.length !== 1) throw new UsageError('Name one resort, for example: piste-scout crowd isola-2000');
    const r = resort(args[0]!), calendar = await loadCalendar(), s = await snapshot(r);
    if (v.log !== undefined) {
      const actual = choice<CrowdLevel>('log', v.log, CROWD_LEVELS), today = parisDay(), date = v.date ?? today;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || date > today) throw new UsageError('--date must be a past day or today, as YYYY-MM-DD');
      const estimate = date === today ? crowdDays(r, s, calendar, 1)[0]! : crowd(r, date, { calendar });
      await logCrowd(home, { at: new Date().toISOString(), resort: r.id, date, actual, estimate });
      console.log(`Noted ${r.name}, ${date}: ${actual} (estimated ${estimate.level})`);
      return;
    }
    const days = crowdDays(r, s, calendar);
    if (v.json) { console.log(JSON.stringify(days, null, 2)); return; }
    console.log(`${r.name}, ${lang === 'zh' ? '粗略估计，不是实测人数' : 'a rough guess, not a head count'}`);
    for (const d of days) {
      const day = new Date(`${d.date}T12:00:00Z`).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      console.log(`  ${day.padEnd(14)}${crowdLevelText(d.level, lang).padEnd(8)}${d.reasons.map((x) => crowdText(x, lang)).join(lang === 'zh' ? '；' : '; ')}`);
    }
  } else if (command === 'day') {
    if (args.length !== 1 || !v.date || !isDay(v.date)) throw new UsageError('Name one resort and a day, for example: piste-scout day isola-2000 --date 2027-01-16');
    const some = findResorts(args[0]!);
    if (some.length > 1) throw new UsageError(`Which one? ${some.map((r) => r.id).join(', ')}`);
    const r = some[0] ?? resort(args[0]!), found = await dayCommand({ resort: r.id, date: v.date, pages: v.pages, lang }, home, snapshot);
    let past: { changes: { code: string; text: string }[]; told: DayFacts } | null = null;
    if (v.since !== undefined) {
      try { const had = JSON.parse(await readFile(v.since, 'utf8')) as DayFacts & { told?: DayFacts }; past = compareDays(had.told ?? had, found, lang); } catch (e) { throw new UsageError(`--since ${v.since}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    if (v.json) console.log(JSON.stringify({ schema: 1, ...found, ...past }, null, 2));
    else console.log([...(past ? [past.changes.length ? (lang === 'zh' ? '有变化：' : 'Changed:') : (lang === 'zh' ? '没有要紧的变化' : 'Nothing much has changed'), ...past.changes.map((c) => `- ${c.text}`), ''] : []), found.text].join('\n'));
    if (!found.opening && !found.weather && !found.bus) process.exitCode = 1;
  } else if (command === 'check') {
    const ids = args.length ? args : Array.isArray(c.resorts) ? c.resorts.map(String) : RESORTS.map((r) => r.id);
    const now = new Date(), rs = [...new Map(ids.flatMap((x) => { const some = findResorts(x); return some.length ? some.map((p) => resort(p.id)) : [resort(x)]; }).map((r) => [r.id, r])).values()], pages = rs.map((r) => pagesOf(r.id, lang, now));
    // A page that several resorts share is asked once.
    const answers = await askTwice(pages.flat(), now), done = rs.map((r, i) => ({ resort: r.id, ...compare(pages[i]!, answers, lang, now) }));
    if (v.json) console.log(JSON.stringify(done, null, 2));
    else rs.forEach((r, i) => printChecked(r, done[i]!, lang));
  } else if (command === 'link') {
    if (!args.length) throw new UsageError('Name a resort, for example: piste-scout link isola-2000 lombarde');
    const s = await linkCommand({ resort: args[0]!, place: args.slice(1).join(' '), kind: v.kind === undefined ? undefined : choice('kind', v.kind, [...SPOTS, 'pass'] as const), lang }, home, snapshot);
    if (!s.resort) throw new UsageError(s.resorts.length ? `Which one? ${s.resorts.map((r) => r.id).join(', ')}` : `Unknown resort "${args[0]}". Known: ${RESORTS.map((r) => r.id).join(', ')}`);
    const found = args.length < 2 || v.kind === 'pass' || !!s.spot;
    if (v.json) console.log(JSON.stringify(s, null, 2));
    else if (found) console.log(s.url);
    else console.error(s.spots.length ? `Which one?\n${s.spots.map((x) => `  --kind ${x.kind} ${x.id}   ${x.name}`).join('\n')}` : `Nothing on the map of ${s.resort.name} has that name.`);
    if (!found) process.exitCode = 1;
  } else if (command === 'serve') {
    const port = Number(v.port ?? 8765);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UsageError('--port must be a number from 1 to 65535');
    await serve({ port, home, snapshot, defaults: { resort: Array.isArray(c.resorts) ? c.resorts[0] : undefined, discipline: c.discipline, level: c.level, lang: c.lang } });
    console.log(`Piste Scout: http://127.0.0.1:${port}  (Ctrl+C to stop)`);
  } else if (ANSWERS.includes(command as About)) {
    if (!args.length) throw new UsageError(`Name a resort, for example: piste-scout ${command} isola-2000`);
    if (v.date !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(v.date) && addDays(v.date, 0) === v.date)) throw new UsageError('--date must be a day, as YYYY-MM-DD');
    const a = await answerCommand({ about: command as About, resorts: args, date: v.date, lang }, home, snapshot);
    if (a.unknown.length) throw new UsageError(`Unknown resort "${a.unknown.join('", "')}". Known: ${RESORTS.map((x) => x.id).join(', ')}`);
    console.log(v.json ? JSON.stringify(a, null, 2) : a.text);
    if (a.resorts.every((x) => !x.ok)) process.exitCode = 1;
  } else throw new UsageError(`Unknown command "${command}"\n\n${HELP}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = e instanceof UsageError || (e as { code?: string }).code?.startsWith('ERR_PARSE_ARGS') ? 2 : 1;
});
