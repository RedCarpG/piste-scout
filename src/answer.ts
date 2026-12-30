// Questions about resorts, answered as data and as text, for any program: the command line, a chat assistant, a script. See docs/API.md.
// Needs neither the dashboard nor files: only a place to keep what was read (Store) and fetch.
import { pagesOf } from './check.ts';
import type { Checked, Page } from './check.ts';
import { copied, viewOf } from './copied.ts';
import type { CopiedView } from './copied.ts';
import { dayFacts, dayText } from './day.ts';
import type { DayFacts } from './day.ts';
import type { Discipline, Level, Rider } from './fit.ts';
import type { Report } from './report.ts';
import { createRecheck } from './recheck.ts';
import { RESORTS } from './resorts.ts';
import { answerText, checkedText, spotText } from './say.ts';
import { site } from './site.ts';
import { findSpots, plain } from './spots.ts';
import type { Spot, SpotKind } from './spots.ts';
import type { Store } from './site.ts';
import type { Lang } from './text.ts';
import type { Resort } from './types.ts';

/** `today`, `pistes` and `weather` read the sources; the others are copied by hand and carry the date they were checked. */
export const ABOUT = ['today', 'pistes', 'weather', 'bus', 'pass', 'rental', 'activities'] as const;
export type About = (typeof ABOUT)[number];
const LIVE: readonly About[] = ['today', 'pistes', 'weather'];

/** The public website. It carries the terrain, the saved piste lists and the hand-copied data. */
export const SITE = 'https://redcarpg.github.io/piste-scout/';
const HOUR = 3_600_000;

export interface Question {
  about?: About;
  /** Ids or names; the name of a valley (Chamonix) stands for all its places. */
  resorts: string[];
  /** With one of these the pistes are sorted by how they suit the rider, else by colour. */
  discipline?: Discipline; level?: Level;
  /** YYYY-MM-DD, for the train times of that day. */
  date?: string;
  lang?: Lang;
}
type Place = { id: string; name: string; group: string };
export type HandCopied = { resort: { id: string; name: string; website: string } } & Omit<CopiedView, 'from'>;
/** `data` is a whole `Report` for today, pistes and weather, and `HandCopied` for the others. */
export type ResortAnswer = Place & ({ ok: true; data: Report | HandCopied; text: string } | { ok: false; error: string; text: string });
export interface Answer {
  about: About; lang: Lang; resorts: ResortAnswer[];
  /** What was asked for and is not here. */
  unknown: string[];
  /** Found, but more than `max`. */
  left: Place[];
  /** Everything above in words, ready to show. */
  text: string;
}
/** `checked.at` says when the pages were asked: up to a day ago. */
export interface CheckAnswer { lang: Lang; resorts: (Place & { checked: Checked; text: string })[]; unknown: string[]; left: Place[]; text: string }
export interface DayQuestion {
  /** Id or name of one resort. */
  resort: string;
  /** YYYY-MM-DD. */
  date: string; lang?: Lang;
  /** Also compare the official pages about its buses with our copy, at most once a day. Takes some seconds. */
  pages?: boolean;
}
export interface Wanted {
  /** Id or name of one resort. */
  resort: string;
  /** What to show there, by its name in either language of the page or its id; without it the whole resort. */
  place?: string;
  /** Narrows `place` down. By itself `pass`, `rental` or `activity` opens that list. */
  kind?: SpotKind | 'pass';
  lang?: Lang;
}
export interface Shown {
  /** Null when the name is not here or stands for several, which are then in `resorts`. */
  resort: Place | null; resorts: Place[];
  spot: Spot | null;
  /** When not exactly one place fits: those that do, or none. */
  spots: Spot[];
  /** What is known about `spot`, in words and with its date; empty while that is null. */
  text: string;
  /** Opens a page of Piste Scout there: put it behind the address of any of them. `url` is the public one. */
  hash: string; url: string;
}
export interface ScoutOptions {
  store: Store; fetch?: typeof fetch; now?: () => number;
  /** The most resorts read for one question, to go easy on the sources. */
  max?: number;
  /** Another way to get a report, for a program that has the terrain and its own cache. */
  report?: (id: string, rider: Rider, lang: Lang) => Promise<Report>;
  /** Stops a check that is under way; `check` then rejects. */
  signal?: AbortSignal;
  /** Milliseconds between two pages of one website in a check. */
  pause?: number;
}

const place = (r: Resort): Place => ({ id: r.id, name: r.name, group: r.shared?.name ?? '' });
const texts = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string');
/** The pages behind the ways to get there, and those on which their leaflets are listed. */
function transitPages(view: CopiedView, all: Page[]): Page[] {
  const t = view.transit, urls = new Set([...(t?.bus ? [t.bus.timetable, t.bus.book] : []), ...(t?.halts.flatMap((h) => h.lines.map((l) => l.url)) ?? [])]);
  const files = new Set([...urls].map((u) => `link ${new URL(u).pathname.split('/').at(-1)!.toLowerCase()}`));
  return all.filter((p) => urls.has(p.url) || p.values.some((v) => files.has(v)));
}
const isPage = (x: unknown): x is Page => { const p = x as Partial<Page> | null; return !!p && typeof p === 'object' && typeof p.url === 'string' && URL.canParse(p.url) && texts(p.what) && texts(p.values) && (p.said === undefined || texts(p.said)) && (p.hash === undefined || typeof p.hash === 'string'); };

/** A day of the calendar, written YYYY-MM-DD. */
export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** By id or name, then by valley, then by whole words that only one name has. Never a guess: "Val" finds nothing. */
export function findResorts(said: string, all: readonly Place[] = RESORTS.map(place)): Place[] {
  const q = plain(said);
  if (!q) return [];
  const same = all.filter((r) => plain(r.id) === q || plain(r.name) === q);
  if (same.length) return same;
  const group = all.filter((r) => r.group && plain(r.group) === q);
  if (group.length) return group;
  const part = all.filter((r) => ` ${plain(r.name)} `.includes(` ${q} `));
  return part.length === 1 ? part : [];
}

export function createScout(o: ScoutOptions) {
  const now = o.now ?? Date.now, max = o.max ?? 4;
  const get = ((url: string, init?: RequestInit) => (o.fetch ?? fetch)(url, { headers: { 'user-agent': 'piste-scout/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(20_000), ...init })) as typeof fetch;
  const pages = site(o.store, SITE, get), report = o.report ?? pages.report;

  const kept = (key: string): { at: number; body: unknown } | null => { try { return JSON.parse(o.store.getItem(key) ?? 'null') as { at: number; body: unknown } | null; } catch { return null; } };
  /** From the website, at most once an hour, so that new timetables arrive without a new version; else the copy in this code. */
  async function handCopied(id: string, lang: Lang): Promise<{ view: CopiedView; pages: Page[] }> {
    const url = `${SITE}copied/${id}${lang === 'zh' ? '' : `.${lang}`}.json`, key = `piste-scout ${url}`;
    let had = kept(key);
    if (!had || !(now() - had.at < HOUR)) {
      const last: unknown = had?.body ?? null;
      try {
        const res = await get(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        had = { at: now(), body: await res.json() };
      } catch { had = { at: now(), body: last }; }
      try { o.store.setItem(key, JSON.stringify(had)); } catch { /* only costs another request */ }
    }
    const at = new Date(now());
    const view = viewOf(had.body, at), pages = view && (had.body as { pages?: unknown }).pages;
    return { view: view ?? viewOf(copied(id, lang, at), at)!, pages: Array.isArray(pages) && pages.length && pages.every(isPage) ? pages : pagesOf(id, lang, at) };
  }

  async function read(id: string, about: About, rider: Rider, lang: Lang): Promise<Report | HandCopied> {
    if (LIVE.includes(about)) return report(id, rider, lang);
    const r = RESORTS.find((x) => x.id === id)!, { from: _, ...view } = (await handCopied(id, lang)).view;
    return { resort: { id: r.id, name: r.name, website: r.website }, ...view };
  }

  const recheck = createRecheck({ store: o.store, fetch: o.fetch ?? fetch, now, pages: async (id, lang, only) => { const { view, pages } = await handCopied(id, lang); return only ? transitPages(view, pages) : pages; }, signal: o.signal, pause: o.pause });

  function pick(said: string[]) {
    const unknown = said.filter((s) => !findResorts(s).length), found = [...new Map(said.flatMap((s) => findResorts(s)).map((r) => [r.id, r])).values()];
    return { unknown, found: found.slice(0, max), left: found.slice(max) };
  }
  /** What was asked for and is not in the answer, in words. */
  function missed({ unknown, left }: { unknown: string[]; left: Place[] }, none: boolean, lang: Lang): string[] {
    const zh = lang === 'zh', names = (x: string[]) => x.join(zh ? '、' : ', '), text: string[] = [];
    if (unknown.length || none) text.push(`${unknown.length ? (zh ? `没有这几家：${names(unknown)}。` : `Not here: ${names(unknown)}. `) : ''}${zh ? '这里有：' : 'Known: '}${names(RESORTS.map((r) => r.name))}`);
    if (left.length) text.push(zh ? `一次最多看 ${max} 家，还没看：${names(left.map((r) => r.name))}` : `At most ${max} at once, not read: ${names(left.map((r) => r.name))}`);
    return text;
  }

  return {
    resorts: (): Place[] => RESORTS.map(place),
    find: (said: string) => findResorts(said),
    async ask(q: Question): Promise<Answer> {
      const about = q.about ?? 'today', lang = q.lang ?? 'en', suited = q.discipline !== undefined || q.level !== undefined;
      const rider: Rider = { discipline: q.discipline ?? 'snowboard', level: q.level ?? 'intermediate' };
      const { unknown, found, left } = pick(q.resorts);
      const resorts = await Promise.all(found.map(async (r): Promise<ResortAnswer> => {
        try {
          const data = await read(r.id, about, rider, lang);
          return { ...r, ok: true, data, text: answerText(data, about, { lang, suited, now: now(), date: q.date ?? null }) };
        } catch (e) {
          const error = e instanceof Error ? e.message : String(e);
          return { ...r, ok: false, error, text: lang === 'zh' ? `【${r.name}】没读到：${error}` : `${r.name}: could not be read (${error})` };
        }
      }));
      const zh = lang === 'zh', text = [...resorts.map((r) => r.text), ...missed({ unknown, left }, !q.resorts.length, lang)];
      if (about === 'pistes' && suited && resorts.length) {
        const who = zh ? `${rider.discipline === 'ski' ? '双板' : '单板'}、${{ beginner: '初级', intermediate: '中级', advanced: '高级', any: '不限水平' }[rider.level]}` : `${rider.level} ${rider.discipline}`;
        text.push(zh ? `适不适合是按${who}和雪道坡度估的，界限是暂定的。` : `Advice is for ${who}, from the slope of each piste. The limits are provisional.`);
      }
      return { about, lang, resorts, unknown, left, text: text.join('\n\n') };
    },
    /** Where on the page something is. The link leads to the resort alone while `spot` is null. */
    async locate(q: Wanted): Promise<Shown> {
      const resorts = findResorts(q.resort), resort = resorts.length === 1 ? resorts[0]! : null, lang = q.lang ?? 'en';
      const to = (hash: string, spot: Spot | null, spots: Spot[], text = ''): Shown => ({ resort, resorts, spot, spots, text, hash, url: SITE + hash });
      if (!resort) return to('', null, []);
      const home = `#${resort.id}`, list = q.kind === 'pass' || q.kind === 'rental' || q.kind === 'activity' ? `${home}/${q.kind}` : home;
      if (!q.place?.trim() || q.kind === 'pass') return to(list, null, []);
      const data = await report(resort.id, { discipline: 'ski', level: 'any' }, lang), all = data.spots, fit = findSpots(q.place, q.kind ? all.filter((x) => x.kind === q.kind) : all);
      return fit.length === 1 ? to(`${home}/${fit[0]!.kind}/${fit[0]!.id}`, fit[0]!, [], spotText(data, fit[0]!, lang, now())) : to(list, null, fit);
    },
    /** What is known about one day at one resort, for a trip. A part that cannot be read is null and stops nothing else; `compareDays` in src/day.ts tells what changed since. Rejects for a resort or a day that does not exist. */
    async day(q: DayQuestion): Promise<DayFacts & { text: string }> {
      const found = findResorts(q.resort), lang = q.lang ?? 'en', r = RESORTS.find((x) => x.id === found[0]?.id);
      if (found.length !== 1 || !r) throw new Error(found.length ? `which one: ${found.map((x) => x.name).join(', ')}` : 'unknown resort');
      if (!isDay(q.date)) throw new Error('not a day: write YYYY-MM-DD');
      const [live, copy, checked] = await Promise.all([
        report(r.id, { discipline: 'ski', level: 'any' }, lang).catch(() => null),
        read(r.id, 'bus', { discipline: 'ski', level: 'any' }, lang) as Promise<HandCopied>,
        q.pages ? recheck([r.id], lang, 'transit').then((m) => m.get(r.id) ?? null, () => { o.signal?.throwIfAborted(); return null; }) : null,
      ]);
      const facts = dayFacts({ id: r.id, name: r.name, website: r.website }, q.date, now(), live, copy, checked);
      return { ...facts, text: dayText(facts, lang) };
    },
    /** Do the official pages still say what was copied by hand? Can take minutes. Found once, it is kept for a day; asked meanwhile, it gives the same check. */
    async check(q: { resorts: string[]; lang?: Lang }): Promise<CheckAnswer> {
      const lang = q.lang ?? 'en', { unknown, found, left } = pick(q.resorts), all = await recheck(found.map((r) => r.id), lang);
      const resorts = found.map((r) => { const checked = all.get(r.id)!; return { ...r, checked, text: checkedText(r.name, checked, lang) }; });
      return { lang, resorts, unknown, left, text: [...resorts.map((r) => r.text), ...missed({ unknown, left }, !q.resorts.length, lang)].join('\n\n') };
    },
  };
}
export type Scout = ReturnType<typeof createScout>;
