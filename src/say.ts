// A report in words. Every part says when its data was reported or read, or when it was checked by hand.
import type { About, HandCopied } from './answer.ts';
import type { Checked, Finding } from './check.ts';
import type { Origin, Report } from './report.ts';
import { crowdLevelText } from './text.ts';
import type { Spot } from './spots.ts';
import type { Lang } from './text.ts';
import type { Hour } from './types.ts';

export interface SayOptions { lang: Lang; suited: boolean; now: number; date: string | null }

interface Train { time: string; kind: string }
/** Planned trains at a station: an empty day has none, null means that nothing is known. */
export interface Trains { at: string; expired: boolean; days: { date: string; arrive: (Train & { from: string; left: string; leftDay: number })[]; depart: (Train & { to: string; there: string; thereDay: number })[] }[] }

const GRADE: Record<Lang, Record<string, string>> = { zh: { green: '绿道', blue: '蓝道', red: '红道', black: '黑道' }, en: { green: 'green', blue: 'blue', red: 'red', black: 'black' } };
/** Names and notes come from outside: one line, not too long, without the joiners that the page uses. */
const line = (s: string, max = 300) => s.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const numbers = (hours: Hour[], k: 'tempC' | 'snowfallCm' | 'rainMm' | 'gustKmh') => hours.map((h) => h[k]).filter((n) => n !== null);
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const paris = (now: number) => new Date(now).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

export const answerText = (data: Report | HandCopied, about: About, o: SayOptions): string => say(data, about, o);
/** What is known about one place of a report: the rest of the report is left out. */
export const spotText = (data: Report, spot: Spot, lang: Lang, now: number): string => say(data, spot, { lang, suited: false, now, date: null });

function say(data: Report | HandCopied, about: About | Spot, { lang, suited, now, date }: SayOptions): string {
  const zh = lang === 'zh', t = (z: string, e: string) => (zh ? z : e), and = t('、', ', '), locale = t('zh-CN', 'en-GB');
  const link = (url: string | null) => (url && /^https:\/\/[^\s<>"]+$/.test(url) ? url : t('（没有网址）', '(no link)'));
  const clock = (iso: string) => new Date(iso).toLocaleString(locale, { timeZone: 'Europe/Paris', month: zh ? 'long' : 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', month: zh ? 'long' : 'short', day: 'numeric', weekday: 'short' });
  const of = (n: number | null, total: number | null) => (n === null ? t('没有报告', 'no report') : total === null ? String(n) : `${n}/${total}`);
  const cm = (n: number | null) => (n === null ? t('没有报告', 'no report') : `${n} ${t('厘米', 'cm')}`);
  const when = (o: Origin) => {
    if (!o.ok) return t(`${line(o.source)} 这次没读到`, `${line(o.source)} could not be read`);
    const at = o.reportedAt ? t(`${clock(o.reportedAt)} 发布的`, `reported ${clock(o.reportedAt)}`) : t(`${clock(o.readAt)} 读的`, `read ${clock(o.readAt)}`);
    return `${line(o.source)}${t('，', ', ')}${at}${o.stale ? t('，刷新失败，这是旧数据', ', OLD: could not refresh') : ''}`;
  };
  /** A list from more than a day ago is about that day. */
  const old = (o: Origin) => (o.ok && now - Date.parse(o.reportedAt ?? o.readAt) > 86_400_000 ? t('，超过一天了，不是今天的情况', ', more than a day old: not about today') : '');
  const checked = (x: { checked: string; expired: boolean }) => (x.expired
    ? t(`【可能已过期】${x.checked} 核对的，可能已经变了，以官网为准`, `MAY BE OUT OF DATE: checked ${x.checked}, see the official page`)
    : t(`${x.checked} 核对的，不是实时的，以官网为准`, `checked ${x.checked}, not live, the official page counts`));
  const forecast = (hours: Hour[]) => {
    const temp = numbers(hours, 'tempC').map(Math.round), snow = numbers(hours, 'snowfallCm'), rain = numbers(hours, 'rainMm'), gust = numbers(hours, 'gustKmh');
    return [
      temp.length ? t(`山顶 ${Math.min(...temp)} 到 ${Math.max(...temp)} 度`, `${Math.min(...temp)} to ${Math.max(...temp)} °C at the top`) : t('气温未知', 'temperature unknown'),
      snow.length ? t(`新雪约 ${Math.round(sum(snow))} 厘米`, `about ${Math.round(sum(snow))} cm of new snow`) : t('降雪未知', 'snowfall unknown'),
      ...(sum(rain) >= 0.5 ? [t(`下雨约 ${Math.round(sum(rain))} 毫米`, `about ${Math.round(sum(rain))} mm of rain`)] : []),
      gust.length ? t(`阵风最大 ${Math.round(Math.max(...gust))} km/h`, `gusts to ${Math.round(Math.max(...gust))} km/h`) : t('风力未知', 'wind unknown'),
    ].join(t('，', ', '));
  };
  const site = t('去官网看：', 'See the website: ');

  function today(r: Report): string[] {
    const s = r.summary.data, a = r.avalanche.data, out: string[] = [];
    if (!s || s.state === 'no_report') {
      const links = [link(r.resort.website), ...r.resort.bulletins.map((b) => link(b.url))].join(' ');
      out.push(t(`开放情况：${s ? '雪场没有当天报告' : '不知道'}（${when(r.summary.origin)}）。`, `Open today: ${s ? 'the resort published no report' : 'unknown'} (${when(r.summary.origin)}). `) + site + links);
    } else {
      const over = r.dayOver ? t('，今天的缆车已经停了，下面是收工时的情况', '; the lifts have stopped for today, this is how the day ended') : '';
      out.push(t(`${s.state === 'closed' ? '今天不营业' : '营业中'}${over}：缆车 ${of(s.liftsOpen, s.liftsTotal)}，雪道 ${of(s.pistesOpen, s.pistesTotal)}（含当天计划开的）`, `${s.state === 'closed' ? 'Closed today' : 'Open'}${over}: lifts ${of(s.liftsOpen, s.liftsTotal)}, pistes ${of(s.pistesOpen, s.pistesTotal)} (with those planned for today)`));
      out.push(t(`雪深：山顶 ${cm(s.snowSummitCm)}，山脚 ${cm(s.snowBaseCm)}${s.lastSnowfall ? `，上次下雪 ${s.lastSnowfall}` : ''}（${when(r.summary.origin)}${old(r.summary.origin)}）`, `Snow: top ${cm(s.snowSummitCm)}, base ${cm(s.snowBaseCm)}${s.lastSnowfall ? `, last snowfall ${s.lastSnowfall}` : ''} (${when(r.summary.origin)}${old(r.summary.origin)})`));
    }
    out.push(r.next.length ? t(`未来 24 小时：${forecast(r.next)}（预报，${when(r.weather.origin)}）`, `Next 24 hours: ${forecast(r.next)} (forecast, ${when(r.weather.origin)})`) : noWeather(r));
    if (a) {
      const past = a.validUntil !== null && Date.parse(a.validUntil) < now;
      const until = a.validUntil ? t(`，${past ? '这份公告已过期，有效到' : '有效到'} ${clock(a.validUntil)}`, `, ${past ? 'this bulletin has EXPIRED, it was valid' : 'valid'} until ${clock(a.validUntil)}`) : '';
      out.push(t(`雪崩：${a.level}/5${a.massif ? `，${line(a.massif)}` : ''}${until}（${when(r.avalanche.origin)}）。以 Météo-France 公告为准`, `Avalanche danger: ${a.level}/5${a.massif ? `, ${line(a.massif)}` : ''}${until} (${when(r.avalanche.origin)}). The Météo-France bulletin counts`));
    } else out.push(t(`雪崩：没有数据（${when(r.avalanche.origin)}）`, `Avalanche danger: no data (${when(r.avalanche.origin)})`));
    const c = r.crowd[0];
    if (c) out.push(t('人流（粗略估计，不是实测）：', 'Crowds (a rough guess, not a count): ') + crowdLevelText(c.level, lang) + t('，', ', ') + c.reasons.map((x) => line(x)).join(t('；', '; ')));
    return out;
  }
  const noWeather = (r: Report) => t(`天气：没有可用的预报（${when(r.weather.origin)}）`, `Weather: no forecast (${when(r.weather.origin)})`);

  function weather(r: Report): string[] {
    if (!r.weather.data?.length) return [noWeather(r)];
    const days = Map.groupBy(r.weather.data, (h) => h.time.slice(0, 10));
    return [t(`天气预报（${when(r.weather.origin)}）：`, `Forecast (${when(r.weather.origin)}):`), ...[...days].map(([d, hours]) => `${day(d)}${t('：', ': ')}${forecast(hours)}`), t('再往后没有预报。', 'Nothing is known after that.')];
  }

  function pistes(r: Report): string[] {
    if (!r.detail.ok) return [t(`哪几条雪道开着：不知道（${when(r.detail)}）。`, `Which pistes are open is unknown (${when(r.detail)}). `) + site + [link(r.resort.website), ...r.resort.bulletins.map((b) => link(b.url))].join(' ')];
    const colour: Record<string, string> = GRADE[lang], noColour = t('难度未知', 'grade unknown');
    const verdict: Record<string, string> = zh ? { good: '适合', ok: '可以滑', avoid: '建议避开', unknown: '看不出适不适合' } : { good: 'good for you', ok: 'possible', avoid: 'better avoided', unknown: 'no advice' };
    const open = r.pistes.filter((p) => p.state === 'open' || p.state === 'scheduled');
    const groups = Map.groupBy(open, (p) => (suited ? verdict[p.verdict]! : colour[p.difficulty ?? ''] ?? noColour)), order = [...Object.values(suited ? verdict : colour), noColour];
    const say = (p: Report['pistes'][number]) => {
      const more = [
        ...(suited ? [colour[p.difficulty ?? ''] ?? noColour] : []),
        ...(p.state === 'scheduled' ? [t('计划开', 'planned')] : []),
        ...(p.grooming === 'groomed' ? [t('已压雪', 'groomed')] : p.grooming === 'none' ? [t('未压雪', 'not groomed')] : []),
        ...(suited && p.verdict === 'avoid' ? p.reasons.map((x) => line(x)) : []),
      ];
      return line(p.name, 60) + (more.length ? t(`（${[...new Set(more)].join('，')}）`, ` (${[...new Set(more)].join(', ')})`) : '');
    };
    return [
      t(`${r.dayOver ? '今天收工时开着的雪道' : '开着的雪道'}（${when(r.detail)}${old(r.detail)}）：${open.length ? '' : '一条也没有'}`, `${r.dayOver ? 'Open when the day ended' : 'Open pistes'} (${when(r.detail)}${old(r.detail)}):${open.length ? '' : ' none'}`),
      ...[...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([name, list]) => t(`${name} ${list.length} 条：`, `${list.length} ${name}: `) + list.map(say).join(and)),
    ];
  }

  function trains(name: string, x: Trains): string[] {
    const days = date ? x.days.filter((d) => d.date === date) : x.days.filter((d) => d.date >= paris(now)).slice(0, 2);
    const kind = (k: string) => (k === 'night' ? t('，夜车', ', night train') : k === 'coach' ? t('，铁路公司的大巴', ', railway coach') : '');
    const before = (n: number) => (n < 0 ? t('前一天 ', 'the day before ') : ''), after = (n: number) => (n > 0 ? t('第二天 ', 'the next day ') : '');
    const none = t('没有车', 'none'), out = [t(`${line(name)} 火车站（SNCF 计划时刻，${x.expired ? '【可能已过期】' : ''}${clock(x.at)}取的，不含晚点和临时取消）：`, `${line(name)} station (planned by SNCF, ${x.expired ? 'MAY BE OUT OF DATE, ' : ''}read ${clock(x.at)}, without delays and late cancellations):`)];
    if (!days.length) out.push(t(`${date ? day(date) : '这两天'}没有数据，看 SNCF Connect`, `Nothing known for ${date ? day(date) : 'these days'}, see SNCF Connect`));
    for (const d of days) {
      const arrive = d.arrive.map((a) => t(`${a.time}（${line(a.from, 60)} ${before(a.leftDay)}${a.left} 开${kind(a.kind)}）`, `${a.time} (left ${line(a.from, 60)} ${before(a.leftDay)}${a.left}${kind(a.kind)})`)).join(and) || none;
      const depart = d.depart.map((a) => t(`${a.time}（${after(a.thereDay)}${a.there} 到 ${line(a.to, 60)}${kind(a.kind)}）`, `${a.time} (at ${line(a.to, 60)} ${after(a.thereDay)}${a.there}${kind(a.kind)})`)).join(and) || none;
      out.push(t(`${day(d.date)}：到站 ${arrive}；发车 ${depart}`, `${day(d.date)}: arrivals ${arrive}; departures ${depart}`));
    }
    return out;
  }

  function bus(r: HandCopied): string[] {
    const x = r.transit;
    if (!x) return [t('大巴和火车：没有这家的资料。', 'Buses and trains: nothing is known here. ') + site + link(r.resort.website)];
    const stations = x.halts.flatMap((h) => { const list = h.trains; return list ? [{ name: h.name, list }] : []; }), b = x.bus;
    const out = [t(`大巴和火车（${checked(x)}）。没有实时晚点${stations.length ? '' : '，也没有火车时刻'}。`, `Buses and trains (${checked(x)}). No live delays${stations.length ? '' : ' and no train times'}.`)];
    if (b) {
      const trip = (list: string[][]) => list.map((s) => s.join(' → ')).join(t('，', ', ')) || t('没有', 'none');
      out.push(t(`滑雪大巴 ${line(b.name)}，从${line(b.city)}出发，${b.from} 到 ${b.to} 之间开；单程 ${line(b.single)}，往返 ${line(b.both)}。前一天中午前订：`, `Ski bus ${line(b.name)} from ${line(b.city)}, runs from ${b.from} to ${b.to}; ${line(b.single)} one way, ${line(b.both)} return. Book by noon the day before: `) + link(b.book) + t(' 时刻表：', ' Timetable: ') + link(b.timetable));
      out.push(t(`去程写的是 ${line(b.town)} 开 → ${line(b.airport)} 开 → 到雪场；回程是 雪场开 → ${line(b.airport)} → ${line(b.town)}。`, `Out: leaves ${line(b.town)} → leaves ${line(b.airport)} → at the resort. Back: leaves the resort → ${line(b.airport)} → ${line(b.town)}. `) + b.ways.map((w) => line(w)).join(t('；', '; ')));
      for (const d of b.days) out.push(t(`${day(d.date)}：去 ${trip(d.out)}；回 ${trip(d.back)}`, `${day(d.date)}: out ${trip(d.out)}; back ${trip(d.back)}`) + ((d.out.length || d.back.length) && !d.bookable ? t('（已过订票时间）', ' (too late to book)') : ''));
      out.push(t(`这里只有这 ${b.days.length} 天，再往后的看时刻表。`, `Only these ${b.days.length} days are listed, see the timetable for later ones.`));
    }
    for (const s of stations) out.push(...trains(s.name, s.list));
    if (stations.length) out.push(t('上面写的是车的始发站和终点站；从别处来要换乘的，去查：', 'These are the first and last stops of each train. For journeys with a change: ') + 'https://www.sncf-connect.com/');
    // Several stops often share a line: it is said once, with all of them.
    const lines = Map.groupBy(x.halts.flatMap((h) => h.lines.map((l) => ({ ...l, halt: h.name }))), (l) => `${l.name}\n${l.text}`);
    for (const same of lines.values()) out.push(t(`${line(same[0]!.name)}：${line(same[0]!.text)}。停 `, `${line(same[0]!.name)}: ${line(same[0]!.text)}. Stops: `) + `${same.map((l) => line(l.halt)).join(and)} ${link(same[0]!.url)}`);
    return out;
  }

  function pass(r: HandCopied): string[] {
    const p = r.pass;
    if (!p) return [t('雪票：没有这家的票价。', 'Lift pass: no prices are known here. ') + site + link(r.resort.website)];
    const out = [t(`雪票${p.name ? ` ${line(p.name)}` : ''}（票价 ${checked(p)}）`, `Lift pass${p.name ? ` ${line(p.name)}` : ''} (prices ${checked(p)})`)];
    if (p.covers) out.push(line(p.covers));
    if (p.rates) {
      const who = (i: number) => { const a = p.ages[i]; return a ? line(a.group) + (a.years ? ` ${line(a.years)}${t(' 岁', '')}` : '') : t('其他', 'other'); };
      for (const row of p.rates.rows) out.push(`${line(row.name)}${t('：', ': ')}${row.prices.map((x, i) => `${who(i)} ${line(x)} ${t('欧元', 'EUR')}`).join(t('，', ', '))}`);
      out.push(t(`这是今天这段日子的价${p.rates.to ? `，到 ${p.rates.to}` : ''}。写成两个数的是网上按日期浮动的范围。`, `These are the prices for this part of the season${p.rates.to ? `, until ${p.rates.to}` : ''}. Two numbers are the range of an online price that changes by date.`));
    } else out.push(t('今天这段日子没有核对过的票价，去官网看。', 'The prices of this part of the season were not checked, see the official page.'));
    out.push(t('怎么买：', 'How to buy: ') + p.steps.map((s) => line(s)).join(' '));
    for (const x of p.tips) out.push(`${line(x.name)}${t('：', ': ')}${line(x.text)} ${link(x.url)}`);
    out.push(`${t('买票：', 'Shop: ')}${link(p.shop)} ${t('价目表：', 'Price list: ')}${link(p.list)}`);
    return out;
  }

  function places(r: HandCopied, kind: 'rental' | 'activities'): string[] {
    const name = kind === 'rental' ? t('雪具租赁', 'Rental') : t('娱乐设施', 'Activities'), s = r.services, list = s?.[kind] ?? [];
    const said = kind === 'rental' ? s?.rentalNote : s?.note, note = said ? [t('补充：', 'Note: ') + line(said)] : [];
    if (s && !list.length && said) return [t(`${name}（${checked(s)}）：官网没有列出。`, `${name} (${checked(s)}): the official pages list none.`), ...note];
    if (!s || !list.length) return [t(`${name}：还没有这家的资料。`, `${name}: nothing is known here yet. `) + site + link(r.resort.website), ...note];
    return [t(`${name}（${checked(s)}）。没有价格，价格看官网：`, `${name} (${checked(s)}). Prices are on the linked pages:`), ...list.map((x) => `${line(x.name)}${t('：', ': ')}${line(x.text)} ${link(x.url)}`), ...note];
  }

  function one(r: Report, s: Spot): string[] {
    const is = (state: string) => {
      const said: Record<string, string> = zh ? { open: '开着', scheduled: '今天计划开，还没说已经开了', on_hold: '暂停', closed: '没开' } : { open: 'open', scheduled: 'planned to open today, not reported open yet', on_hold: 'on hold', closed: 'not open' };
      const known = said[state];
      if (!r.detail.ok || !known) return t(`开没开不知道（${r.detail.ok ? '当天的清单里没有它，' : ''}${when(r.detail)}）。`, `whether it is open is unknown (${r.detail.ok ? 'it is not in the list of the day, ' : ''}${when(r.detail)}). `) + site + link(r.resort.website);
      if (old(r.detail)) return t(`旧清单里写的是${known}，不是今天的情况`, `an old list says ${known}, that is not about today`);
      return r.dayOver ? t(`今天的缆车已经停了，收工时的情况是：${known}`, `the lifts have stopped for today; when the day ended: ${known}`) : known;
    };
    const from = (state?: string) => (r.detail.ok && state && state !== 'unknown' ? [t(`开放情况：${when(r.detail)}${old(r.detail)}`, `Open or not: ${when(r.detail)}${old(r.detail)}`)] : []), colon = t('：', ': '), name = line(s.name, 80);
    const place = (x: { text: string; url: string } | undefined) => (x && r.services ? [`${name}${colon}${line(x.text)} ${link(x.url)}`, t(`资料 ${checked(r.services)}`, `This was ${checked(r.services)}`)] : [name]);
    switch (s.kind) {
      case 'piste': {
        const p = typeof s.ref === 'number' ? r.pistes[s.ref] : undefined, grade = s.difficulty ? GRADE[lang][s.difficulty] : t('难度未知', 'grade unknown');
        const groomed = p?.grooming === 'groomed' ? t('，已压雪', ', groomed') : p?.grooming === 'partial' ? t('，压了一部分', ', partly groomed') : p?.grooming === 'none' ? t('，未压雪', ', not groomed') : '';
        return [`${name}${t('，', ', ')}${grade}${colon}${is(p?.state ?? 'unknown')}${groomed}`, ...from(p?.state)];
      }
      case 'lift': { const state = r.lifts.find((l) => l.line === s.ref)?.state; return [`${name}${t('，缆车', ', lift')}${colon}${is(state ?? 'unknown')}`, ...from(state)]; }
      case 'entrance': { const e = r.entrances[Number(s.ref)]; return [name + (e ? t(`，海拔 ${e.bottomM} 米`, `, at ${e.bottomM} m`) : '')]; }
      case 'stop': {
        const x = r.transit, h = x?.halts[Number(s.ref)];
        return x && h ? [name, ...h.lines.map((l) => `${line(l.name)}${colon}${line(l.text)} ${link(l.url)}`), t(`资料 ${checked(x)}。班次和火车时刻另外查`, `This was ${checked(x)}. Ask about buses for the times`)] : [name];
      }
      case 'rental': return place(r.services?.rental[Number(s.ref)]);
      case 'activity': return place(r.services?.activities[Number(s.ref)]);
      case 'camera': return [`${name}${t('，摄像头，画面在官网，这里读不到：', ', camera; the picture is on its own page and cannot be read here: ')}${link(r.cameras[Number(s.ref)]?.url ?? null)}`];
    }
  }

  const live = () => data as Report, copy = () => data as HandCopied;
  if (typeof about === 'object') return one(live(), about).join('\n');
  const body = { today: () => today(live()), pistes: () => pistes(live()), weather: () => weather(live()), bus: () => bus(copy()), pass: () => pass(copy()), rental: () => places(copy(), 'rental'), activities: () => places(copy(), 'activities') }[about]();
  return [zh ? `【${line(data.resort.name)}】` : line(data.resort.name), ...body].join('\n');
}

/** What a check found, in words. What needs a look comes first, with its address. */
export function checkedText(name: string, c: Checked, lang: Lang): string {
  const zh = lang === 'zh', t = (a: string, b: string) => (zh ? a : b), at = new Date(c.at).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 16);
  const what = (f: Finding) => f.what.map((w) => line(w, 80)).join(t('、', ', ')), full = (f: Finding) => `- ${what(f)}${t('：', ': ')}${line(f.why)} ${f.url}`;
  const total = c.changed.length + c.gone.length + c.unread.length + c.same.length + c.unsure.length;
  const out = [zh ? `【${line(name)}】` : line(name), t(`巴黎时间 ${at} 核对了 ${total} 个官方页面：对不上 ${c.changed.length}，页面没了 ${c.gone.length}，没读到 ${c.unread.length}，没有能比的 ${c.unsure.length}，还对得上 ${c.same.length}。`,
    `${total} official pages checked at ${at} Paris time: ${c.changed.length} differ, ${c.gone.length} gone, ${c.unread.length} not read, ${c.unsure.length} with nothing to compare, ${c.same.length} still the same.`)];
  const some = (list: Finding[], max: number, between: string) => list.slice(0, max).map(what).join(between) + (list.length > max ? t(` 等 ${list.length} 个`, ` and ${list.length - max} more`) : '');
  const part = (list: Finding[], head: string) => { if (list.length) out.push(head, ...list.map(full)); };
  part(c.changed, t('和抄录的对不上（要有人去看，不一定是抄错）：', 'Differs from our copy (somebody has to look, the copy may still be right):'));
  part(c.gone, t('页面没有了：', 'The page is gone:'));
  // A website that refuses does so for all its pages: said once, with one address.
  if (c.unread.length) out.push(t('没读到，不算核对过：', 'Could not be read, so not checked:'));
  for (const same of Map.groupBy(c.unread, (f) => `${new URL(f.url).host} ${f.why}`).values()) out.push(`- ${some(same, 6, t('、', ', '))}${t('：', ': ')}${line(same[0]!.why)} ${same[0]!.url}`);
  if (c.unsure.length) out.push(t('读到了，但没有能比的数字：', 'Read, but nothing to compare: ') + some(c.unsure, 12, t('；', '; ')));
  if (c.same.length) out.push(t('还对得上：', 'Still the same: ') + some(c.same, 12, t('；', '; ')));
  out.push(t('「还对得上」只是说抄来的数字还在页面上，不是说没有新加的内容。PDF 只看得出换没换。', '"Still the same" means that the copied numbers are still on the page, not that nothing was added. For a PDF it only says whether it is another file.'));
  return out.join('\n');
}
