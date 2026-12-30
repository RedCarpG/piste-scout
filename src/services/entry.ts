import type { Lang } from '../text.ts';
import type { LonLat } from '../types.ts';

export type Words = Record<Lang, string>;
/** What an entry is, for programs: these words stay the same in every language. */
export type ServiceKind = 'rental' | 'sledging' | 'dog-sled' | 'snowmobile' | 'ice-driving' | 'karting' | 'snowshoe' | 'yooner' | 'snooc' | 'fatbike' | 'snowkite' | 'paragliding' | 'zipline' | 'tubing' | 'night-skiing' | 'snow-volley' | 'ice-rink' | 'pool' | 'visit' | 'games' | 'climbing' | 'playground' | 'cinema' | 'planetarium' | 'museum' | 'spa';
/** `at` is null where no page gives the place. No prices: they change, and the link leads to them. */
export interface Entry { name: string | Words; kind: ServiceKind; at: LonLat | null; url: string; text: Words }
export interface Services { rental: Entry[]; activities: Entry[]; note: Words | null; /** Said above the shops. */ rentalNote?: Words }

export const shop = (name: string, at: LonLat | null, url: string, zh: string, en: string): Entry => ({ name, kind: 'rental', at, url, text: { zh, en } });
export const thing = (kind: ServiceKind, zh: string, en: string, at: LonLat | null, url: string, text: Words): Entry => ({ name: { zh, en }, kind, at, url, text });

const ALSO = {
  touring: ['登山滑雪板', 'touring skis'], split: ['分体单板', 'splitboards'], nordic: ['越野滑雪板', 'cross-country skis'], shoes: ['雪鞋', 'snowshoes'], sledges: ['雪橇', 'sledges'],
  scoot: ['雪地滑板车', 'snowscoots'], snooc: ['Snooc 坐式滑具', 'Snoocs'], yooner: ['Yooner 坐式滑具', 'Yooners'], clothes: ['滑雪服', 'ski clothing'], beacon: ['雪崩安全装备', 'avalanche gear'],
} as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May'];
/** A shop whose page gives its facts in a fixed form: place, daily hours (null: open daily, no hours given; false: it does not say daily either), last day of the season as month-day or null, and what it rents beside boards and skis. */
export function rents(name: string, at: LonLat | null, url: string, place: string | Words, hours: string | Words | null | false, until: string | null, also: (keyof typeof ALSO)[] = []): Entry {
  const where = typeof place === 'string' ? { zh: place, en: place } : place, [m, d] = (until ?? '').split('-').map(Number);
  const when = typeof hours === 'string' ? { zh: hours, en: hours } : hours;
  const zh = [where.zh, hours || until ? [when ? `每天 ${when.zh}` : hours === false ? '官网没写哪天、几点开' : '每天开，官网没写几点', until && `到 ${m} 月 ${d} 日`].filter(Boolean).join('，') : '官网没写营业时间'];
  const en = [where.en, hours || until ? [when ? `Daily ${when.en}` : hours === false ? 'Its page gives no days or hours' : 'Daily, its page gives no hours', until && `until ${d} ${MONTHS[m! - 1]}`].filter(Boolean).join(', ') : 'Its page gives no hours'];
  if (also.length) {
    const w = also.map((k) => ALSO[k]), last = w.at(-1)!, first = w.slice(0, -1);
    zh.push(`也租${first.length ? `${first.map((x) => x[0]).join('、')}和` : ''}${last[0]}`); en.push(`Also ${first.length ? `${first.map((x) => x[1]).join(', ')} and ` : ''}${last[1]}`);
  }
  return shop(name, at, url, zh.join('。'), en.join('. '));
}
