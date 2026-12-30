// One day at one resort: what is known about it now, and what has changed since somebody was told. For a program that reminds people before a trip, see docs/API.md.
// It keeps nothing and sends nothing: whoever asks keeps the answer and hands it back the next time.
import type { HandCopied } from './answer.ts';
import type { Checked } from './check.ts';
import { addDays, parisDay } from './crowd.ts';
import { NOTICE } from './notices.ts';
import type { Report } from './report.ts';
import type { Lang } from './text.ts';
import type { Hour } from './types.ts';

/** Provisional limits for a change that is worth telling. `lifts` is a share of all lifts. */
export const CHANGE = { snowCm: 10, gustKmh: 10, rainMm: 2, lifts: 0.25 };
/**
 * When a report says how the day of a resort goes. A plan is out from early on; without one, all shut before the lifts start says nothing,
 * and in the evening everything is shut. One of the sources writes "in preparation" and "on hold" alike, so until the lifts run both count as planned.
 */
const PLANS = '05:00', CLOSED = '08:00', RUNNING = '09:30', EVENING = '16:30';
/** The skiing day, for wind, rain and temperature. */
const FROM = 'T08', TO = 'T17';

export interface DayOpening { at: string; state: 'open' | 'closed'; liftsOpen: number; liftsTotal: number; onHold: number }
/** `freshCm`: snow by 17:00 of the day, counted from 17:00 of the day before, or from midnight once that is all the forecast still has. */
export interface DayWeather { at: string; freshCm: number | null; freshFrom: 'eve' | 'midnight'; gustKmh: number | null; rainMm: number | null; tempC: [min: number, max: number] | null }
/** `out`: leaves the town, leaves the stop near the airport, arrives. `back`: leaves the resort, the stop near the airport, the town. */
export interface DayBus { name: string; out: string[][]; back: string[][]; bookable: boolean; book: string; timetable: string; checked: string; expired: boolean }
/** What a check of the official pages about buses found. `differ`: pages that no longer say what was copied, or are gone. */
export interface DayPages { at: string; differ: { what: string[]; url: string; why: string }[]; unread: number; compared: number }
/** What is null is not known (yet), and never a change. */
export interface DayFacts {
  resort: { id: string; name: string; website: string };
  /** The day it is about, YYYY-MM-DD, and when this was put together. */
  date: string; at: string;
  /** The last usable report of the resort, on the day itself or before it. */
  opening: DayOpening | null;
  /** The forecast reaches three days ahead. */
  weather: DayWeather | null;
  depth: { summitCm: number | null; baseCm: number | null } | null;
  avalanche: { level: number; validUntil: string | null } | null;
  /** The ski bus from Nice, up to six days ahead. Null as well where there is none. */
  bus: DayBus | null;
  /** Only when it was asked for. */
  pages: DayPages | null;
}
export type ChangeCode = 'snow' | 'wind' | 'rain' | 'closed' | 'open' | 'lifts' | 'avalanche' | 'bus' | 'timetable';
/** `short` fits into one spoken sentence, `text` has the figures. */
export interface Change { code: ChangeCode; short: string; text: string; url?: string }

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const numbers = (hours: Hour[], k: 'tempC' | 'snowfallCm' | 'rainMm' | 'gustKmh') => hours.map((h) => h[k]).filter((n) => n !== null);
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

function openingOf(r: Report): DayOpening | null {
  const at = r.detail.ok ? r.detail.reportedAt : null, all = r.lifts, count = (...states: string[]) => all.filter((l) => states.includes(l.state)).length;
  if (!at || r.dayOver || count('unknown') * 2 >= all.length) return null;
  const time = clock(at), runs = time >= RUNNING, onHold = runs ? count('on_hold') : 0, liftsOpen = runs ? count('open', 'scheduled') : count('open', 'scheduled', 'on_hold');
  if (time > EVENING || time < PLANS) return null;
  // A resort that publishes nothing looks shut in some lists.
  const shut = !liftsOpen && !onHold;
  if (shut ? time < CLOSED || r.summary.data?.state !== 'closed' : !runs && !count('scheduled')) return null;
  return { at, state: shut ? 'closed' : 'open', liftsOpen, liftsTotal: all.length, onHold };
}

function weatherOf(r: Report, date: string): DayWeather | null {
  const o = r.weather.origin, hours = r.weather.data ?? [];
  if (!o.ok || o.stale) return null;
  const day = hours.filter((h) => h.time >= date + FROM && h.time <= `${date}${TO}:00`), eve = `${addDays(date, -1)}${TO}:00`;
  if (day.length < 10) return null;
  const freshFrom = hours[0]!.time <= eve ? 'eve' : 'midnight', from = freshFrom === 'eve' ? eve : `${date}T00:00`;
  // The amount at an hour fell in the hour before it.
  const snow = numbers(hours.filter((h) => h.time > from && h.time <= `${date}${TO}:00`), 'snowfallCm'), gust = numbers(day, 'gustKmh'), rain = numbers(day, 'rainMm'), temp = numbers(day, 'tempC').map(Math.round);
  return {
    at: o.readAt, freshFrom, freshCm: snow.length ? Math.round(sum(snow)) : null, gustKmh: gust.length ? Math.round(Math.max(...gust)) : null,
    rainMm: rain.length ? Math.round(sum(rain) * 10) / 10 : null, tempC: temp.length ? [Math.min(...temp), Math.max(...temp)] : null,
  };
}

/** Puts together what a report and the copied timetables say about a day. Either may be missing. */
export function dayFacts(resort: DayFacts['resort'], date: string, now: number, r: Report | null, copy: HandCopied | null, checked: Checked | null): DayFacts {
  const t = copy?.transit, b = t?.bus, d = b?.days.find((x) => x.date === date), s = r?.summary, a = r?.avalanche;
  return {
    resort, date, at: new Date(now).toISOString(),
    opening: r && openingOf(r), weather: r && weatherOf(r, date),
    depth: s?.data && s.origin.ok && !s.origin.stale && (s.data.snowSummitCm !== null || s.data.snowBaseCm !== null) ? { summitCm: s.data.snowSummitCm, baseCm: s.data.snowBaseCm } : null,
    avalanche: a?.data && a.origin.ok && !a.origin.stale && !(a.data.validUntil && Date.parse(a.data.validUntil) < now) ? { level: a.data.level, validUntil: a.data.validUntil } : null,
    bus: t && b && d ? { name: b.name, out: d.out, back: d.back, bookable: d.bookable, book: b.book, timetable: b.timetable, checked: t.checked, expired: t.expired } : null,
    pages: checked && {
      at: checked.at, differ: [...checked.changed, ...checked.gone].map(({ what, url, why }) => ({ what, url, why })),
      unread: checked.unread.length, compared: checked.changed.length + checked.gone.length + checked.same.length,
    },
  };
}

const trips = (list: string[][], zh: boolean) => list.map((s) => s.join(' → ')).join(zh ? '，' : ', ') || (zh ? '没有车' : 'none');

/**
 * What is different from what the person was told, and what they will have been told once they hear of it: hand `told` back the next time.
 * Small steps add up, because a part of `told` only moves on when it is told, or when it was not known before.
 */
export function compareDays(told: DayFacts, now: DayFacts, lang: Lang): { changes: Change[]; told: DayFacts } {
  const zh = lang === 'zh', changes: Change[] = [], { text: _, ...had } = told as DayFacts & { text?: string }, next: DayFacts = { ...had, at: now.at }, add = (code: ChangeCode, z: string, e: string, more: { short?: [zh: string, en: string]; url?: string } = {}) => { const text = zh ? z : e; changes.push({ code, short: more.short?.[zh ? 0 : 1] ?? text, text, ...(more.url && { url: more.url }) }); };
  if (told.resort.id !== now.resort.id || told.date !== now.date) throw new Error('not the same day at the same resort');

  const a = told.opening, b = now.opening;
  if (!a) next.opening = b;
  else if (b && Date.parse(b.at) > Date.parse(a.at)) {
    const when = `${parisDay(new Date(b.at)) === parisDay(new Date(now.at)) ? '' : `${parisDay(new Date(b.at))} `}${clock(b.at)}`, share = (x: DayOpening) => x.liftsOpen / x.liftsTotal, counts = `${b.liftsOpen}/${b.liftsTotal}`;
    const held = b.onHold ? [`，${b.onHold} 条暂停`, `, ${b.onHold} on hold`] as const : ['', ''] as const;
    if (b.state !== a.state) add(b.state, b.state === 'closed' ? `雪场没开（${when} 的报告）` : `雪场开了，缆车 ${counts}${held[0]}（${when} 的报告）`, b.state === 'closed' ? `the resort is closed (reported ${when})` : `the resort is open, lifts ${counts}${held[1]} (reported ${when})`);
    else if (b.state === 'open' && Math.abs(share(b) - share(a)) >= CHANGE.lifts) add('lifts', `缆车从 ${a.liftsOpen}/${a.liftsTotal} 变成 ${counts}${held[0]}（${when} 的报告）`, `lifts went from ${a.liftsOpen}/${a.liftsTotal} to ${counts}${held[1]} (reported ${when})`);
    if (changes.length) next.opening = b;
  }

  const v = told.weather, w = now.weather;
  if (!v) next.weather = w;
  else if (w) {
    const keep: DayWeather = { ...v, at: w.at, tempC: w.tempC ?? v.tempC };
    if (v.freshCm === null || (w.freshCm !== null && w.freshFrom !== v.freshFrom)) { keep.freshCm = w.freshCm; keep.freshFrom = w.freshFrom; }
    else if (w.freshCm !== null && Math.abs(w.freshCm - v.freshCm) >= CHANGE.snowCm) { add('snow', `预报新雪从约 ${v.freshCm} 厘米变成约 ${w.freshCm} 厘米`, `forecast of new snow went from about ${v.freshCm} to about ${w.freshCm} cm`); keep.freshCm = w.freshCm; }
    // Over the limit or under it again, and not by a hair.
    const crossed = (x: number, y: number, limit: number, step: number) => x >= limit !== y >= limit && Math.abs(y - x) >= step;
    if (v.gustKmh === null) keep.gustKmh = w.gustKmh;
    else if (w.gustKmh !== null && crossed(v.gustKmh, w.gustKmh, NOTICE.gustKmh, CHANGE.gustKmh)) {
      const up = w.gustKmh > v.gustKmh;
      add('wind', `预报阵风从 ${v.gustKmh} 变成 ${w.gustKmh} km/h${up ? '，高处缆车可能停' : ''}`, `forecast gusts went from ${v.gustKmh} to ${w.gustKmh} km/h${up ? ', high lifts may stop' : ''}`); keep.gustKmh = w.gustKmh;
    }
    if (v.rainMm === null) keep.rainMm = w.rainMm;
    else if (w.rainMm !== null && crossed(v.rainMm, w.rainMm, CHANGE.rainMm, CHANGE.rainMm)) {
      if (w.rainMm > v.rainMm) add('rain', `预报会下雨，约 ${Math.round(w.rainMm)} 毫米`, `rain is forecast now, about ${Math.round(w.rainMm)} mm`); else add('rain', '预报不怎么下雨了', 'hardly any rain is forecast any more');
      keep.rainMm = w.rainMm;
    }
    next.weather = keep;
  }

  next.depth = now.depth ?? told.depth;
  const x = told.avalanche, y = now.avalanche;
  if (!x) next.avalanche = y;
  else if (y && y.level > x.level && y.level >= NOTICE.avalanche) { add('avalanche', `雪崩等级从 ${x.level} 升到 ${y.level}（共 5 级，以 Météo-France 公告为准）`, `avalanche danger rose from ${x.level} to ${y.level} of 5, the Météo-France bulletin counts`, { short: [`雪崩等级升到 ${y.level}`, `avalanche danger rose to ${y.level}`] }); next.avalanche = y; }

  const p = told.bus, q = now.bus;
  if (!p) next.bus = q;
  else if (q) {
    if (JSON.stringify([p.out, p.back]) !== JSON.stringify([q.out, q.back])) add('bus', `大巴 ${q.name} 班次改了：去 ${trips(q.out, zh)}；回 ${trips(q.back, zh)}`, `ski bus ${q.name} has other times: out ${trips(q.out, zh)}; back ${trips(q.back, zh)}`, { short: ['大巴班次改了', 'the ski bus has other times'], url: q.timetable });
    next.bus = q;
  }

  if (now.pages) {
    const known = new Set(told.pages?.differ.map((f) => f.url));
    for (const f of now.pages.differ) if (!known.has(f.url)) add('timetable', `官网的「${f.what.join('、')}」和抄来的对不上，班次以官网为准（${f.why}）`, `the official page "${f.what.join(', ')}" differs from our copy, go by the page (${f.why})`, { short: ['交通官网和抄来的班次对不上', 'an official transport page differs from our copy'], url: f.url });
    next.pages = { ...now.pages, differ: [...(told.pages?.differ.filter((f) => !now.pages!.differ.some((g) => g.url === f.url)) ?? []), ...now.pages.differ] };
  }
  return { changes, told: next };
}

/** What is known about the day in words, a line for each part; what is not known is said too. */
export function dayText(f: DayFacts, lang: Lang): string {
  const zh = lang === 'zh', t = (z: string, e: string) => (zh ? z : e), today = parisDay(new Date(f.at));
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(t('zh-CN', 'en-GB'), { timeZone: 'UTC', month: zh ? 'long' : 'short', day: 'numeric', weekday: 'short' });
  const when = (iso: string) => `${day(parisDay(new Date(iso)))} ${clock(iso)}`, w = f.weather, o = f.opening, b = f.bus, a = f.avalanche, p = f.pages, out = [`${f.resort.name}${t('，', ', ')}${day(f.date)}`];
  if (w) {
    const fresh = w.freshCm === null ? t('降雪未知', 'snowfall unknown') : t(`新雪约 ${w.freshCm} 厘米（${w.freshFrom === 'eve' ? '从前一天 17:00' : '从当天零点'}算起）`, `about ${w.freshCm} cm of new snow since ${w.freshFrom === 'eve' ? '17:00 the day before' : 'midnight'}`);
    out.push(t('预报（山顶）：', 'Forecast at the top: ') + [fresh, w.gustKmh === null ? t('风力未知', 'wind unknown') : t(`阵风最大 ${w.gustKmh} km/h${w.gustKmh >= NOTICE.gustKmh ? '，高处缆车可能停' : ''}`, `gusts to ${w.gustKmh} km/h${w.gustKmh >= NOTICE.gustKmh ? ', high lifts may stop' : ''}`),
      ...(w.rainMm !== null && w.rainMm >= 0.5 ? [t(`下雨约 ${Math.round(w.rainMm)} 毫米`, `about ${Math.round(w.rainMm)} mm of rain`)] : []), ...(w.tempC ? [t(`${w.tempC[0]} 到 ${w.tempC[1]} 度`, `${w.tempC[0]} to ${w.tempC[1]} °C`)] : [])].join(t('，', ', ')) + t(`（${when(w.at)} 读的）`, ` (read ${when(w.at)})`));
  } else out.push(f.date > addDays(today, 3) ? t('预报：只到三天后，那天还看不到', 'Forecast: it reaches three days ahead, not yet to that day') : t('预报：这次没读到', 'Forecast: could not be read'));
  out.push(o ? t(`开放：${o.state === 'closed' ? '没开' : `缆车 ${o.liftsOpen}/${o.liftsTotal}（含计划开的）${o.onHold ? `，${o.onHold} 条暂停` : ''}`}，${when(o.at)} 的报告${parisDay(new Date(o.at)) === f.date ? '' : '，不是那天的'}`, `Open: ${o.state === 'closed' ? 'closed' : `lifts ${o.liftsOpen}/${o.liftsTotal} with those planned${o.onHold ? `, ${o.onHold} on hold` : ''}`}, reported ${when(o.at)}${parisDay(new Date(o.at)) === f.date ? '' : ', not about that day'}`)
    : t(`开放：没有可用的报告，看官网 ${f.resort.website}`, `Open: no usable report, see ${f.resort.website}`));
  if (f.depth) { const cm = (n: number | null) => (n === null ? t('没有报告', 'no report') : `${n} ${t('厘米', 'cm')}`); out.push(t(`雪深：山顶 ${cm(f.depth.summitCm)}，山脚 ${cm(f.depth.baseCm)}`, `Snow depth: top ${cm(f.depth.summitCm)}, base ${cm(f.depth.baseCm)}`)); }
  if (a) out.push(t(`现在的雪崩等级：${a.level}/5${a.validUntil ? `，有效到 ${when(a.validUntil)}` : ''}，以 Météo-France 公告为准`, `Avalanche danger now: ${a.level}/5${a.validUntil ? `, valid until ${when(a.validUntil)}` : ''}, the Météo-France bulletin counts`));
  if (b) {
    out.push(t(`大巴 ${b.name}：去 ${trips(b.out, zh)}；回 ${trips(b.back, zh)}`, `Ski bus ${b.name}: out ${trips(b.out, zh)}; back ${trips(b.back, zh)}`));
    if (b.out.length || b.back.length) out.push(b.bookable ? t(`订票：${day(addDays(f.date, -1))}中午前 ${b.book}`, `Book by noon on ${day(addDays(f.date, -1))}: ${b.book}`) : t('订票时间已经过了', 'Too late to book'));
    out.push(t(`时刻表是 ${b.checked} 抄的${b.expired ? '，【可能已过期】' : ''}，临时停运这里看不到：${b.timetable}`, `Times copied ${b.checked}${b.expired ? ', MAY BE OUT OF DATE' : ''}, sudden cancellations are not seen here: ${b.timetable}`));
  }
  if (p) {
    out.push(p.differ.length ? t('交通官网：有对不上的，以官网为准：', 'Official transport pages: some differ, go by the page:') : p.compared ? t(`交通官网：${when(p.at)} 比过 ${p.compared} 页，抄来的都还在${p.unread ? `，另有 ${p.unread} 页没读到` : ''}`, `Official transport pages: ${p.compared} compared ${when(p.at)}, what was copied still stands${p.unread ? `, ${p.unread} more could not be read` : ''}`) : t('交通官网：这次一页也没比成', 'Official transport pages: none could be compared'));
    for (const d of p.differ) out.push(`- ${d.what.join(t('、', ', '))}${t('：', ': ')}${d.why} ${d.url}`);
  }
  return out.join('\n');
}

/** The same in one sentence, for a reminder on the day before, and a line of details below it. */
export function dayBrief(f: DayFacts, lang: Lang): { short: string; detail: string } {
  const zh = lang === 'zh', t = (z: string, e: string) => (zh ? z : e), w = f.weather, o = f.opening, b = f.bus, runs = !!b && (b.out.length > 0 || b.back.length > 0), short: string[] = [], detail: string[] = [];
  if (w) {
    if (w.freshCm !== null) short.push(w.freshCm ? t(`新雪约 ${w.freshCm} 厘米`, `about ${w.freshCm} cm of new snow`) : t('没有新雪', 'no new snow'));
    if (w.gustKmh !== null) short.push(t(`阵风 ${w.gustKmh} km/h${w.gustKmh >= NOTICE.gustKmh ? '，高处缆车可能停' : ''}`, `gusts to ${w.gustKmh} km/h${w.gustKmh >= NOTICE.gustKmh ? ', high lifts may stop' : ''}`));
    if (w.rainMm !== null && w.rainMm >= CHANGE.rainMm) short.push(t('会下雨', 'rain'));
  }
  if (!short.length) short.push(t('天气没读到', 'the forecast could not be read'));
  if (o?.state === 'closed') short.push(t('最近的报告说没开', 'the last report says closed'));
  if (runs && b.bookable) short.push(parisDay(new Date(f.at)) === addDays(f.date, -1) ? t('大巴今天中午前要订', 'book the bus by noon today') : t('大巴前一天中午前要订', 'book the bus by noon the day before'));
  detail.push(o ? (o.state === 'closed' ? '' : t(`缆车 ${o.liftsOpen}/${o.liftsTotal}（${clock(o.at)} 的报告）`, `lifts ${o.liftsOpen}/${o.liftsTotal} (reported ${clock(o.at)})`)) : t('开放情况没有报告', 'no report on what is open'));
  if (b) detail.push(runs ? t(`大巴去 ${b.out.map((x) => x[0]).join('、') || '没有'}，回 ${b.back.map((x) => x[0]).join('、') || '没有'}${b.bookable ? '' : '，订票时间已过'}${b.expired ? '（时刻表可能已过期）' : ''}`, `bus out ${b.out.map((x) => x[0]).join(', ') || 'none'}, back ${b.back.map((x) => x[0]).join(', ') || 'none'}${b.bookable ? '' : ', too late to book'}${b.expired ? ' (times may be out of date)' : ''}`) : t('那天没有滑雪大巴', 'no ski bus that day'));
  if (f.pages?.differ.length) detail.push(t('交通官网有对不上的，班次以官网为准', 'an official transport page differs from our copy, go by the page'));
  return { short: short.join(t('，', ', ')), detail: detail.filter(Boolean).join(t('；', '; ')) };
}
