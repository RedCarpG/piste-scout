// Asks the official pages behind the hand-copied timetables, prices and shops whether they still say the same. `piste-scout check` runs it, and so can any other program.
// It reads and compares; it corrects nothing, writes nothing, and what it could not read is never counted as unchanged.
import { addDays, parisDay } from './crowd.ts';
import { SEASON_END } from './fresh.ts';
import { passes } from './passes.ts';
import { SAID } from './said.ts';
import { services } from './services.ts';
import type { Lang } from './text.ts';
import { transit } from './transit.ts';

/** What a page said when somebody last compared it with our copy: those of our values that were on it and its price lists and leaflets, or the fingerprint of a file. */
export interface Said { said?: string[]; hash?: string }
/** One official page: what we use it for, and which prices, times and days we say it says. */
export interface Page extends Said { url: string; what: string[]; values: string[] }
/** Why something is as it is, for programs: these words stay the same in every language. */
export type Reason = keyof typeof WORDS;
/** `none`: the page is not there any more. `unread`: nobody knows. */
export type Answer = { kind: 'page'; values: Set<string> } | { kind: 'file'; hash: string } | { kind: 'none'; reason: Reason } | { kind: 'unread'; reason: Reason };
/** `values`: the prices, times, days or files it is about. `why` says all of it in words. */
export interface Finding { what: string[]; url: string; reason: Reason; values: string[]; why: string }
export interface Checked {
  at: string;
  /** Something of ours is no longer on the page, or the file is another one. */
  changed: Finding[];
  gone: Finding[]; unread: Finding[]; same: Finding[];
  /** Read, but there was nothing on it to compare. */
  unsure: Finding[];
}

const WORDS = {
  lost: { zh: '页面上不再有：', en: 'No longer on the page: ' }, 'other-file': { zh: '文件换了', en: 'It is another file now' },
  there: { zh: '还在页面上：', en: 'Still on the page: ' }, 'same-file': { zh: '文件没换', en: 'It is the same file' },
  'no-numbers': { zh: '页面还在，但上面没有能比的数字', en: 'The page is there, but nothing on it to compare' }, 'first-time': { zh: '是文件，没有上次的可比', en: 'A file that was never compared before' },
  'not-found': { zh: '页面没有了', en: 'The page is gone' }, 'to-home': { zh: '页面没有了，转到了首页', en: 'The page is gone and leads to the home page' },
  refused: { zh: '网站不让程序读', en: 'The website does not let programs read it' }, 'server-error': { zh: '网站出错', en: 'The website has a fault' }, timeout: { zh: '网站太久没有回应', en: 'The website took too long' },
  offline: { zh: '连不上', en: 'No connection' }, 'too-large': { zh: '内容太大', en: 'Too large' }, 'not-a-pdf': { zh: '网站没有给出 PDF', en: 'The website did not send the PDF' }, 'odd-address': { zh: '转到了不能读的地址', en: 'It leads to an address that is not read' },
} satisfies Record<string, Record<Lang, string>>;

const MONTHS = ['january janvier jan janv', 'february février fevrier feb févr fév fev', 'march mars mar', 'april avril apr avr', 'may mai', 'june juin jun', 'july juillet jul juil', 'august août aout aug', 'september septembre sept sep', 'october octobre oct', 'november novembre nov', 'december décembre decembre dec déc'];
const monthOf = new Map(MONTHS.flatMap((names, i) => names.split(' ').map((n) => [n, i + 1] as const))), NAMES = [...monthOf.keys()].sort((a, b) => b.length - a.length).join('|');
const DAY_FIRST = new RegExp(`(?<!\\d)(\\d{1,2})(?:er|st|nd|rd|th)?(?: of)? (${NAMES})(?![a-zà-ÿ])`, 'g'), MONTH_FIRST = new RegExp(`(?<![a-zà-ÿ])(${NAMES})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, 'g');
const two = (n: number | string) => String(n).padStart(2, '0');

/** Every price, clock time and day of the year in a text, written one way: "€46.40", "08:30", "04-18". A price between two ends moves from day to day and is left out. */
export function valuesIn(text: string): Set<string> {
  const t = text.normalize('NFC').toLowerCase().replaceAll('\u2060', '').replace(/[\u00a0\u202f\u2009]/g, ' '), out = new Set<string>();
  const price = (n: string) => out.add(`€${Number(n.replace(/\s/g, '').replace(',', '.')).toFixed(2)}`);
  for (const m of t.matchAll(/(?<![\d.,–-]|[–-] )(\d{1,4}(?: ?[.,] ?\d{1,2})?) ?(?:€|euros?\b|eur\b)/g)) price(m[1]!);
  for (const m of t.matchAll(/€ ?(\d{1,4}(?:[.,]\d{1,2})?)(?![\d–-])/g)) price(m[1]!);
  for (const m of t.matchAll(/(?<![\d:.,])([01]?\d|2[0-3]) ?(?::|h) ?([0-5]\d)(?!\d)(?: ?([ap])\.?m\b)?/g)) out.add(`${two(m[3] === 'p' && +m[1]! < 12 ? +m[1]! + 12 : m[1]!)}:${m[2]}`);
  for (const m of t.matchAll(/(?<![\d:.,])([01]?\d|2[0-3]) ?h(?![a-z\d]| \d)/g)) out.add(`${two(m[1]!)}:00`);
  for (const m of t.matchAll(/(?<![\d:.,])(1[0-2]|\d) ?([ap])\.?m\b/g)) out.add(`${two((+m[1]! % 12) + (m[2] === 'p' ? 12 : 0))}:00`);
  const day = (d: number, m: number) => { if (d >= 1 && d <= 31 && m >= 1 && m <= 12) out.add(`${two(m)}-${two(d)}`); };
  for (const m of t.matchAll(DAY_FIRST)) day(+m[1]!, monthOf.get(m[2]!)!);
  for (const m of t.matchAll(MONTH_FIRST)) day(+m[2]!, monthOf.get(m[1]!)!);
  for (const m of t.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(?:20)?\d{2})?(?![\d/])/g)) day(+m[1]!, +m[2]!);
  for (const m of t.matchAll(/(\d{1,2}) ?月 ?(\d{1,2}) ?日/g)) day(+m[2]!, +m[1]!);
  return out;
}

const nameOf = (url: string) => { const name = new URL(url).pathname.split('/').at(-1)!; try { return decodeURIComponent(name).toLowerCase(); } catch { return name.toLowerCase(); } };
const isFile = (url: string) => /\.pdf$/i.test(new URL(url).pathname);
/** The value a page has when it links to that file. An operator often puts a new leaflet beside the old one, whose own address stays as it was. */
const link = (url: string) => `link ${nameOf(url)}`;
/** A linked file that looks like a price list or a timetable, and not one for the summer. */
export const isList = (value: string) => /^link .*(tarif|grille|horaire|navette|ligne)/.test(value) && !/(^|[^a-z])([ée]t[ée]|summer)([^a-z]|$)/.test(value);

const NAMED: Record<string, string> = { nbsp: ' ', euro: '€', amp: '&', eacute: 'é', ucirc: 'û', ndash: '–', mdash: '—', quot: '"', lt: '<', gt: '>' };
/** The words of a page that a reader sees. Goes over the page once, so that a broken one cannot hold up the program. */
export function wordsOf(html: string): string {
  const low = html.replace(/[A-Z]+/g, (x) => x.toLowerCase()), out: string[] = [];
  for (let at = 0; ;) {
    const open = low.indexOf('<', at);
    out.push(html.slice(at, open < 0 ? undefined : open));
    if (open < 0) break;
    const hidden = /^<(script|style|noscript|template)\b/.exec(low.slice(open, open + 12))?.[1], end = low.startsWith('<!--', open) ? '-->' : '>';
    const from = hidden ? low.indexOf(`</${hidden}`, open) : open, close = from < 0 ? -1 : low.indexOf(end, from);
    if (close < 0) break;
    at = close + end.length;
  }
  return out.join(' ')
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{1,20}));/gi, (all, dec?: string, hex?: string, name?: string) => (name ? NAMED[name.toLowerCase()] ?? all : String.fromCodePoint(Math.min(0x10ffff, dec ? +dec : parseInt(hex!, 16)))))
    .replace(/\s+/g, ' ').trim();
}

/** Lets whatever else runs in this process have its turn. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

async function readPage(html: string): Promise<Answer> {
  const title = wordsOf(/<title[^>]*>([^<]*)/i.exec(html.slice(0, 50_000))?.[1] ?? '');
  if (/just a moment|attention required|access denied|captcha|are you a robot/i.test(title)) return { kind: 'unread', reason: 'refused' };
  if (/\b404\b|not found|introuvable|n.existe (?:pas|plus)/i.test(title)) return { kind: 'none', reason: 'not-found' };
  const words = wordsOf(html);
  await breathe();
  const values = valuesIn(words);
  await breathe();
  for (const m of html.matchAll(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) try {
    const url = new URL(m[1] ?? m[2]!, 'https://x.invalid');
    if (isFile(url.href)) values.add(link(url.href));
  } catch { /* not an address */ }
  return { kind: 'page', values };
}

const LIMIT = 10_000_000, PAGE_LIMIT = 4_000_000, TIME = 20_000, STEPS = 5;
/** Only public websites: no plain http, no bare host names, no addresses in numbers. */
const isPublic = (u: URL) => u.protocol === 'https:' && !u.port && !u.username && /\.[a-z][a-z\d-]*$/i.test(u.hostname) && !/\.(local|localhost|internal|lan|home|arpa)$/i.test(u.hostname);

/** Reads one page. Whatever goes wrong is an answer too, except that the caller has stopped. */
export async function ask(url: string, fetcher: typeof fetch, signal?: AbortSignal): Promise<Answer> {
  const own = AbortSignal.timeout(TIME), both = signal ? AbortSignal.any([signal, own]) : own;
  try {
    const first = new URL(url);
    let at = first, res: Response;
    for (let step = 0; ; step++) {
      if (!isPublic(at)) return { kind: 'unread', reason: 'odd-address' };
      res = await fetcher(at, { redirect: 'manual', signal: both, headers: { 'user-agent': 'piste-scout/0.1', accept: 'text/html,application/pdf;q=0.9,*/*;q=0.5', 'accept-language': 'en,fr;q=0.8' } });
      const to = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (!to) break;
      await res.body?.cancel();
      if (step === STEPS) return { kind: 'unread', reason: 'odd-address' };
      at = new URL(to, at);
    }
    if (!res.ok) await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return { kind: 'none', reason: 'not-found' };
    if (!res.ok) return { kind: 'unread', reason: [401, 403, 429].includes(res.status) ? 'refused' : 'server-error' };
    if (at.pathname.length < 2 && first.pathname.length > 1) { await res.body?.cancel(); return { kind: 'none', reason: 'to-home' }; }
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of res.body ?? []) {
      size += part.length;
      if (size > LIMIT) return { kind: 'unread', reason: 'too-large' };
      parts.push(part);
    }
    const body = new Uint8Array(size);
    let n = 0;
    for (const p of parts) { body.set(p, n); n += p.length; }
    if (new TextDecoder().decode(body.subarray(0, 5)) === '%PDF-') {
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
      return { kind: 'file', hash: [...hash.subarray(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('') };
    }
    if (isFile(url)) return { kind: 'unread', reason: 'not-a-pdf' };
    if (size > PAGE_LIMIT) return { kind: 'unread', reason: 'too-large' };
    return await readPage(new TextDecoder().decode(body));
  } catch (e) {
    signal?.throwIfAborted();
    return { kind: 'unread', reason: own.aborted ? 'timeout' : 'offline' };
  }
}

/** Pages on which an operator lists its leaflets. */
const SHELVES: [start: string, page: string][] = [
  ['https://storage.googleapis.com/is-wp-68-prod/', 'https://www.lignesdazur.com/preparer-mon-voyage/aller-a-la-montagne/dans-les-stations-de-ski/'],
  ['https://zou.maregionsud.fr/public/media/file/2026-11/zou06_', 'https://zou.maregionsud.fr/zou-neige-vers-valberg-greolieres-les-neiges'],
];

/** Every official page behind what was copied for a resort, taken from what is shown between now and the end of the season, with what it said when it was last compared. */
export function pagesOf(resort: string, lang: Lang = 'en', now = new Date(), said: Record<string, Said> = SAID): Page[] {
  const all = new Map<string, Page>(), zh = lang === 'zh';
  const add = (url: string, what: string, values: Iterable<string> = []) => {
    const p = all.get(url) ?? { url, what: [], values: [], ...said[url] };
    if (!p.what.includes(what)) p.what.push(what);
    p.values = [...new Set([...p.values, ...values])].sort();
    all.set(url, p);
    if (isFile(url)) for (const [start, page] of SHELVES) if (url.startsWith(start)) add(page, zh ? '时刻表目录' : 'List of timetables', [link(url)]);
  };
  // No price period is shorter than a week, so every fifth day meets them all.
  for (let day = parisDay(now); ; day = addDays(day, 5)) {
    const noon = new Date(`${day}T12:00:00Z`), t = transit(resort, lang, noon), p = passes(resort, lang, noon), s = services(resort, lang, noon);
    if (t?.bus) {
      add(t.bus.timetable, `${t.bus.name} ${zh ? '时刻表' : 'timetable'}`);
      add(t.bus.book, `${t.bus.name} ${zh ? '订票' : 'booking'}`, [...valuesIn(`${t.bus.single} ; ${t.bus.both}`), link(t.bus.timetable)]);
    }
    for (const l of t?.halts.flatMap((h) => h.lines) ?? []) add(l.url, l.name, valuesIn(l.text));
    if (p) {
      const rates = valuesIn((p.rates?.rows.flatMap((r) => r.prices) ?? []).filter((x) => !x.includes('–')).map((x) => `${x} €`).join(' ; '));
      if (p.rates?.to) rates.add(p.rates.to.slice(5));
      add(p.list, zh ? '雪票票价' : 'Lift pass prices', rates);
      add(p.shop, zh ? '雪票购票' : 'Lift pass shop', isFile(p.list) ? [...rates, link(p.list)] : rates);
      for (const x of p.tips) add(x.url, `${zh ? '雪票' : 'Lift pass'} ${x.name}`, valuesIn(x.text));
    }
    for (const x of s ? [...s.rental, ...s.activities] : []) add(x.url, x.name, valuesIn(x.text));
    if (day > SEASON_END) break;
  }
  return [...all.values()];
}

const NAMES_EN = 'January February March April May June July August September October November December'.split(' ');
const plain = (v: string, lang: Lang) => {
  if (v.startsWith('€')) return `${v.slice(1).replace('.00', '')}\u00a0€`;
  if (v.startsWith('link ')) return v.slice(5);
  if (!/^\d\d-\d\d$/.test(v)) return v;
  const [m, d] = v.split('-').map(Number) as [number, number];
  return lang === 'zh' ? `${m} 月 ${d} 日` : `${d} ${NAMES_EN[m - 1]}`;
};
/** A day of this winter that is over: a page may well drop it. */
const over = (v: string, today: string) => /^\d\d-\d\d$/.test(v) && `${+v.slice(0, 2) > 7 ? +SEASON_END.slice(0, 4) - 1 : SEASON_END.slice(0, 4)}-${v}` < today;

type Kind = Exclude<keyof Checked, 'at'>;
/** What an answer means for our copy. A price list that is gone from the page is a change; one that is still there does not yet say that our numbers hold. */
export function judge(p: Page, a: Answer, now: Date): { kind: Kind; reason: Reason; values: string[] } {
  const say = (kind: Kind, reason: Reason, values: string[] = []) => ({ kind, reason, values });
  if (a.kind === 'none') return say('gone', a.reason);
  if (a.kind === 'unread') return say('unread', a.reason);
  if (a.kind === 'file') return !p.hash ? say('unsure', 'first-time') : p.hash === a.hash ? say('same', 'same-file') : say('changed', 'other-file');
  const today = parisDay(now), ours = (p.said ?? []).filter((v) => (v.startsWith('link ') || p.values.includes(v)) && !over(v, today)), lost = ours.filter((v) => !a.values.has(v));
  return lost.length ? say('changed', 'lost', lost) : ours.some((v) => p.values.includes(v)) ? say('same', 'there', ours) : say('unsure', 'no-numbers');
}

/** Pages of one website are read one after the other, this far apart. */
const PAUSE = 1000;

/** Asks every page once, a website at a time each, and hands on what it answered. Rejects only when `signal` stops it. */
export async function askAll(pages: { url: string }[], fetcher: typeof fetch = fetch, signal?: AbortSignal, pause = PAUSE): Promise<Map<string, Answer>> {
  const answers = new Map<string, Answer>(), sites = new Map<string, string[]>();
  for (const { url } of pages) { const host = URL.canParse(url) ? new URL(url).host : ''; if (sites.get(host)?.includes(url)) continue; sites.set(host, [...(sites.get(host) ?? []), url]); }
  await Promise.all([...sites.values()].map(async (urls) => {
    for (const [i, url] of urls.entries()) {
      if (i) await new Promise((done) => setTimeout(done, pause));
      signal?.throwIfAborted();
      answers.set(url, await ask(url, fetcher, signal));
    }
  }));
  return answers;
}

/** What the answers mean, page by page, in words. */
export function compare(pages: Page[], answers: Map<string, Answer>, lang: Lang, now: Date): Checked {
  const out: Checked = { at: now.toISOString(), changed: [], gone: [], unread: [], same: [], unsure: [] };
  for (const p of pages) {
    const { kind, reason, values } = judge(p, answers.get(p.url) ?? { kind: 'unread', reason: 'offline' }, now);
    out[kind].push({ what: p.what, url: p.url, reason, values, why: WORDS[reason][lang] + values.map((v) => plain(v, lang)).join(lang === 'zh' ? '、' : ', ') });
  }
  return out;
}

/**
 * Some shops leave a card out now and then. So a page that seems to have lost something, or to be gone, is asked once more, and only what is missing both times counts.
 */
export async function askTwice(pages: Page[], now = new Date(), fetcher: typeof fetch = fetch, signal?: AbortSignal, pause = PAUSE): Promise<Map<string, Answer>> {
  const answers = await askAll(pages, fetcher, signal, pause);
  const doubtful = pages.filter((p) => ['changed', 'gone'].includes(judge(p, answers.get(p.url)!, now).kind));
  for (const [url, b] of await askAll(doubtful, fetcher, signal, pause)) {
    const a = answers.get(url)!;
    if (a.kind === 'page' && b.kind === 'page') answers.set(url, { kind: 'page', values: new Set([...a.values, ...b.values]) });
    else if (b.kind !== 'unread') answers.set(url, b);
  }
  return answers;
}

export interface CheckOptions { lang?: Lang; now?: Date; fetcher?: typeof fetch; signal?: AbortSignal; pause?: number }
/** Asks the pages and compares them with our copy. Takes about a second a page of the same website; rejects only when `signal` stops it. */
export async function check(pages: Page[], { lang = 'en', now = new Date(), fetcher = fetch, signal, pause = PAUSE }: CheckOptions = {}): Promise<Checked> {
  return compare(pages, await askTwice(pages, now, fetcher, signal, pause), lang, now);
}
