#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { append, cachedGetter, collect, fit, latest, loadTerrain, matchPistes, RESORTS } from './index.ts';
import type { Discipline, Level, Resort, Rider, Snapshot, Sourced } from './index.ts';

const HELP = `piste-scout status [resort ...]        snow, lifts, avalanche bulletin
piste-scout pistes <resort>            pistes open today, with advice for you

  --discipline snowboard|ski   --level beginner|intermediate|advanced
  --all    also list closed pistes      --json   machine-readable output

Defaults come from ~/.piste-scout/config.json: {"resorts": [...], "discipline": "...", "level": "..."}
Resorts: ${RESORTS.map((r) => r.id).join(', ')}`;

const DISCIPLINES: Discipline[] = ['snowboard', 'ski'], LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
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
    const now = Date.now(), next = s.weather.data.filter((h) => { const t = new Date(h.time).getTime(); return t >= now && t < now + 86_400_000; });
    const max = (k: 'gustKmh') => next.reduce((m, h) => Math.max(m, h[k] ?? 0), 0);
    const snow = next.reduce((m, h) => m + (h.snowfallCm ?? 0), 0);
    console.log(`  Next 24 h  ${snow.toFixed(0)} cm new snow, gusts to ${max('gustKmh').toFixed(0)} km/h at the top (${origin(s.weather)})`);
  } else console.log(`  Weather    unavailable (${origin(s.weather)})`);
}

async function pistes(r: Resort, s: Snapshot, rider: Rider, all: boolean) {
  if (!s.detail.ok) return [];
  const { pistes: terrain } = await loadTerrain(r.id);
  const order = { good: 0, ok: 1, avoid: 2, unknown: 3 };
  return matchPistes(s.detail.data.pistes, terrain, r)
    .filter((m) => all || m.status.state === 'open' || m.status.state === 'scheduled')
    .map((m) => ({ ...m.status, ...fit(rider, m.status, m.terrain), runs: m.terrain.map((t) => t.id) }))
    .sort((a, b) => order[a.verdict] - order[b.verdict] || a.name.localeCompare(b.name));
}

async function main(): Promise<void> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: { discipline: { type: 'string' }, level: { type: 'string' }, all: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  });
  const [command, ...args] = positionals, c = await config();
  if (v.help || !command) { console.log(HELP); return; }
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
    const s = await snapshot(r), rows = await pistes(r, s, rider, v.all ?? false);
    if (v.json) { console.log(JSON.stringify({ resort: r.id, rider, detail: { ...s.detail, data: undefined }, pistes: rows }, null, 2)); return; }
    if (!s.detail.ok) { console.log(`${r.name}: no list of pistes today, see ${r.website} (${origin(s.detail)})`); return; }
    console.log(`${r.name}, ${rider.level} ${rider.discipline} (${origin(s.detail)})`);
    if (!rows.length) console.log('  No pistes open.');
    for (const p of rows) console.log(`  ${p.verdict.padEnd(8)}${(p.difficulty ?? '?').padEnd(6)}${p.state.padEnd(10)}${p.name}: ${p.reasons.join('; ')}`);
  } else throw new UsageError(`Unknown command "${command}"\n\n${HELP}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = e instanceof UsageError || (e as { code?: string }).code?.startsWith('ERR_PARSE_ARGS') ? 2 : 1;
});
