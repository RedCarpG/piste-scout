// What scripts/check-copied.ts knows without the network: which official pages stand behind the hand-copied data, which of our times, prices and dates a page still says, and what that means.
import { addDays } from '../src/crowd.ts';
import { SEASON_END } from '../src/fresh.ts';
import { passes } from '../src/passes.ts';
import { RESORTS } from '../src/resorts.ts';
import { services } from '../src/services.ts';
import { transit } from '../src/transit.ts';

/** One official page and what we say it says. `checked`: the day somebody last compared the two. */
export interface Source { url: string; checked: string; users: { resort: string; what: string }[]; values: string[] }
/** What a page answered. `none`: it is not there any more. `unread`: nobody knows, which is never the same as unchanged. */
export type Answer = { kind: 'page'; values: Set<string> } | { kind: 'file'; hash: string } | { kind: 'none'; why: string } | { kind: 'unread'; why: string };
/** What is remembered of a page between two runs. `seen`: those of our values that it has said since `checked`. Dates tell since when. */
export interface Entry { checked: string; seen: string[]; hash?: string; read?: string; missing?: Record<string, string>; changed?: string; none?: { since: string; why: string }; unread?: { since: string; why: string } }
export type State = Record<string, Entry>;

const MONTHS = [['january', 'janvier', 'jan', 'janv'], ['february', 'février', 'fevrier', 'feb', 'févr', 'fev'], ['march', 'mars', 'mar'], ['april', 'avril', 'apr', 'avr'], ['may', 'mai'], ['june', 'juin', 'jun'], ['july', 'juillet', 'jul', 'juil'], ['august', 'août', 'aout', 'aug'], ['september', 'septembre', 'sept', 'sep'], ['october', 'octobre', 'oct'], ['november', 'novembre', 'nov'], ['december', 'décembre', 'decembre', 'dec', 'déc']];
const monthOf = new Map(MONTHS.flatMap((names, i) => names.map((n) => [n, i + 1] as const))), NAMES = [...monthOf.keys()].sort((a, b) => b.length - a.length).join('|');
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
  for (const m of t.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})(?:er|st|nd|rd|th)?(?: of)? (${NAMES})(?![a-zà-ÿ])`, 'g'))) day(+m[1]!, monthOf.get(m[2]!)!);
  for (const m of t.matchAll(new RegExp(`(?<![a-zà-ÿ])(${NAMES})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, 'g'))) day(+m[2]!, monthOf.get(m[1]!)!);
  for (const m of t.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(?:20)?\d{2})?(?![\d/])/g)) day(+m[1]!, +m[2]!);
  return out;
}

const file = (url: string) => decodeURIComponent(new URL(url).pathname.split('/').at(-1)!).toLowerCase();
const isFile = (url: string) => /\.pdf$/i.test(new URL(url).pathname);
/** The value a page has when it links to that file. An operator often puts a new leaflet beside the old one, whose own address stays as it was. */
const link = (url: string) => `link ${file(url)}`;

const NAMED: Record<string, string> = { nbsp: ' ', euro: '€', amp: '&', eacute: 'é', ucirc: 'û', ndash: '–', mdash: '—', quot: '"', lt: '<', gt: '>' };
/** The words of a page that a reader sees. */
export const wordsOf = (html: string): string => html
  .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => (name ? NAMED[name.toLowerCase()] ?? all : String.fromCodePoint(Math.min(0x10ffff, dec ? +dec : parseInt(hex!, 16)))))
  .replace(/\s+/g, ' ').trim();

/** Reads the HTML of a page that answered "200 OK". */
export function pageAnswer(html: string): Answer {
  const title = wordsOf(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ''), words = wordsOf(html);
  if (/just a moment|attention required|access denied|captcha|are you a robot/i.test(title)) return { kind: 'unread', why: '网站拦住了脚本' };
  if (/\b404\b|not found|introuvable|n.existe (?:pas|plus)/i.test(title)) return { kind: 'none', why: `页面标题是「${title.slice(0, 60)}」` };
  if (words.length < 200) return { kind: 'unread', why: '内容要在浏览器里才显示' };
  const values = valuesIn(words);
  for (const m of html.matchAll(/\bhref\s*=\s*["']?([^"'\s>]+\.pdf)\b/gi)) { try { values.add(link(new URL(m[1]!, 'https://x.invalid').href)); } catch { /* not an address */ } }
  return { kind: 'page', values };
}

/** Pages on which an operator lists its leaflets. */
const SHELVES: [start: string, page: string][] = [
  ['https://storage.googleapis.com/is-wp-68-prod/', 'https://www.lignesdazur.com/preparer-mon-voyage/aller-a-la-montagne/dans-les-stations-de-ski/'],
  ['https://zou.maregionsud.fr/public/', 'https://zou.maregionsud.fr/zou-neige-vers-valberg-greolieres-les-neiges'],
];

/** Every official page behind the data copied by hand, read off what the page itself shows on any day from `today` to the end of the season. */
export function sources(today: string, resorts: string[] = RESORTS.map((r) => r.id)): Source[] {
  const all = new Map<string, Source>();
  const add = (url: string, checked: string, resort: string, what: string, values: Iterable<string> = []) => {
    const s = all.get(url) ?? { url, checked, users: [], values: [] };
    if (checked < s.checked) s.checked = checked;
    if (!s.users.some((u) => u.resort === resort && u.what === what)) s.users.push({ resort, what });
    s.values = [...new Set([...s.values, ...values])].sort();
    all.set(url, s);
    if (isFile(url)) for (const [start, page] of SHELVES) if (url.startsWith(start)) add(page, checked, resort, `${what}（时刻表目录）`, [link(url)]);
  };
  for (const id of resorts) for (let day = today; ; day = addDays(day, 1)) {
    const now = new Date(`${day}T12:00:00Z`), t = transit(id, 'en', now), p = passes(id, 'en', now), s = services(id, 'en', now);
    if (t?.bus) {
      add(t.bus.timetable, t.checked, id, `大巴 ${t.bus.name} 时刻表`);
      add(t.bus.book, t.checked, id, `大巴 ${t.bus.name} 订票`, [...valuesIn(`${t.bus.single} ${t.bus.both}`), link(t.bus.timetable)]);
    }
    for (const l of t?.halts.flatMap((h) => h.lines) ?? []) add(l.url, t!.checked, id, `交通 ${l.name}`, valuesIn(l.text));
    if (p) {
      const rates = (p.rates?.rows.flatMap((r) => r.prices) ?? []).filter((x) => !x.includes('–')).map((x) => `${x} €`);
      add(p.list, p.checked, id, '雪票票价', [...valuesIn(rates.join(' ; ')), ...(p.rates?.to ? [p.rates.to.slice(5)] : [])]);
      add(p.shop, p.checked, id, '雪票购票', isFile(p.list) ? [link(p.list)] : []);
      for (const x of p.tips) add(x.url, p.checked, id, `雪票 ${x.name}`, valuesIn(x.text));
    }
    for (const x of s ? [...s.rental, ...s.activities] : []) add(x.url, s!.checked, id, `${x.kind === 'rental' ? '租赁' : '娱乐'} ${x.name}`, valuesIn(x.text));
    if (day >= SEASON_END) break;
  }
  return [...all.values()];
}

/**
 * What to remember of a page after asking it. A page is changed when it no longer says something of ours that it said before, or when a file is another file.
 * It stays so until somebody has looked: until our own copy no longer has the value, or has a newer day of checking.
 */
export function judge(s: Source, a: Answer, before: Entry | undefined, today: string): Entry {
  const old = before?.checked === s.checked ? before : undefined, seen = (old?.seen ?? []).filter((v) => s.values.includes(v));
  const kept: Entry = { checked: s.checked, seen, ...(old?.hash && { hash: old.hash }), ...(old?.read && { read: old.read }), ...(old?.changed && { changed: old.changed }) };
  const missing = Object.fromEntries(Object.entries(old?.missing ?? {}).filter(([v]) => s.values.includes(v)));
  if (a.kind === 'unread') return { ...kept, ...(Object.keys(missing).length && { missing }), ...(old?.none && { none: old.none }), unread: { since: old?.unread?.since ?? today, why: a.why } };
  if (a.kind === 'none') return { ...kept, ...(Object.keys(missing).length && { missing }), none: { since: old?.none?.since ?? today, why: a.why } };
  if (a.kind === 'file') return { ...kept, read: today, hash: old?.hash ?? a.hash, ...(old?.hash && old.hash !== a.hash ? { changed: old.changed ?? today } : { changed: undefined }) };
  const gone = seen.filter((v) => !a.values.has(v)).map((v) => [v, missing[v] ?? today] as const);
  return { ...kept, read: today, seen: [...new Set([...seen, ...s.values.filter((v) => a.values.has(v))])].sort(), ...(gone.length && { missing: Object.fromEntries(gone) }) };
}

/** Whether somebody should look at the page again. */
export const alarming = (e: Entry): boolean => !!(e.missing || e.changed || e.none);
