import { addDays, isPublicHoliday, parisDay } from './crowd.ts';
import type { Lang } from './text.ts';
import type { LonLat } from './types.ts';

/** Copied by hand from the operators' timetables for the winter of 2026-27, see DATA.md. Nothing here is live. */
export const CHECKED = '2026-12-24';

type Words = Record<Lang, string>;
/** Leaves the first town stop, leaves the stop near the airport, arrives at the resort; the other way round for the way back. */
type Trip = [string, string, string];
interface SkiBus {
  name: string; from: string; to: string;
  out: (day: Day) => Trip[]; back: (day: Day) => Trip[];
  /** Minutes from the first stop to the resort. */
  minutes: number;
  single: string; both: string; book: string; timetable: string;
  /** Where to get on in Nice, and how to get there. */
  town: string; airport: string; ways: Words[];
}
interface Line { name: Words; text: Words | ((date: string) => Words); url: string }
interface Halt { kind: 'bus' | 'train'; name: string; at: LonLat; /** Entrance in whose part of the resort it is. */ part?: number; lines: Line[] }
interface Travel { bus: SkiBus | null; halts: Halt[] }
interface Day { date: string; weekday: number; holiday: boolean }

const rest = (d: Day) => d.weekday === 0 || d.holiday, friday = (d: Day) => d.weekday === 5 && !d.holiday, saturday = (d: Day) => d.weekday === 6 && !d.holiday;
/** Saturdays with the timetable for school holidays, marked one by one in the leaflet. */
const HOLIDAY_SATURDAYS = ['2026-12-19', '2026-12-26', '2027-01-02', '2027-02-06', '2027-02-13', '2027-02-20', '2027-02-27', '2027-03-06', '2027-04-03', '2027-04-10', '2027-04-17'];

const PDF = 'https://storage.googleapis.com/is-wp-68-prod/uploads-prod/2026/11/', BOOK = 'https://www.lignesdazur.com/rejoignez-les-stations-de-ski-avec-le-bus-100-neige/';
const neige = {
  name: '100% Neige', single: '10\u00a0€', both: '14\u00a0€', book: BOOK, town: 'Vauban', airport: 'Grand Arénas',
  ways: [
    { zh: 'Vauban：电车 1 号线', en: 'Vauban: tram 1' },
    { zh: 'Grand Arénas：从机场航站楼坐电车 2 号线，这一段免费。火车坐到 Nice Saint-Augustin，在这里换乘', en: 'Grand Arénas: tram 2 from the airport terminals, free as far as here. By train, change here at Nice Saint-Augustin' },
  ],
};

const isola: SkiBus = {
  ...neige, from: '2026-12-05', to: '2027-04-18', minutes: 135, timetable: `${PDF}Isola-2000_compressed.pdf`,
  out: (d) => {
    const holidays = HOLIDAY_SATURDAYS.includes(d.date);
    return [['06:50', '07:15', '09:05'], ...(rest(d) || saturday(d) ? [['13:00', '13:25', '15:15'] as Trip] : []), ...(friday(d) || holidays ? [['18:00', '18:25', '20:15'] as Trip] : [])];
  },
  back: (d) => [...(HOLIDAY_SATURDAYS.includes(d.date) ? [['08:31', '10:30', '11:00'] as Trip] : []), ...(saturday(d) ? [['12:51', '14:50', '15:20'] as Trip] : []), ['16:51', '18:50', '19:20']],
};
const auron: SkiBus = {
  ...neige, from: '2026-12-05', to: '2027-04-11', minutes: 135, timetable: `${PDF}Auron_compressed.pdf`,
  out: (d) => [['07:00', '07:25', '09:15'], ...(saturday(d) ? [['11:00', '11:25', '13:15'] as Trip] : []), ...(rest(d) || saturday(d) ? [['14:30', '14:55', '16:45'] as Trip] : []), ...(friday(d) ? [['18:00', '18:25', '20:15'] as Trip] : [])],
  back: (d) => [...(rest(d) || saturday(d) ? [['11:00', '12:50', '13:20'] as Trip] : []), ['17:00', '18:50', '19:20']],
};
const weekendsAfter = (d: Day) => d.date <= '2027-03-07' || d.weekday === 0 || d.weekday === 6;
const valberg: SkiBus = {
  name: 'Zou! 83', from: '2026-12-19', to: '2027-03-28', minutes: 125, single: '6\u00a0€', both: '12\u00a0€', book: 'https://skibus.stvesas.com/',
  timetable: 'https://zou.maregionsud.fr/public/media/file/2026-11/zou06_ligne83_nice_valberg_hiver_2026_2027.pdf', town: 'Vauban', airport: 'Aéroport T2',
  ways: [{ zh: 'Vauban：电车 1 号线', en: 'Vauban: tram 1' }, { zh: '机场：2 号航站楼上车', en: 'Airport: stops at Terminal 2' }],
  out: (d) => [...(weekendsAfter(d) ? [['07:30', '07:50', '09:35'] as Trip] : []), ...(['2026-12-19', '2026-12-26', '2027-02-06', '2027-02-13', '2027-02-20', '2027-02-27'].includes(d.date) ? [['13:30', '13:50', '15:40'] as Trip] : [])],
  back: (d) => [...(['2026-12-26', '2027-01-02', '2027-02-13', '2027-02-20', '2027-02-27', '2027-03-06'].includes(d.date) ? [['08:30', '10:10', '10:30'] as Trip] : []), ...(weekendsAfter(d) ? [['16:45', '18:25', '18:50'] as Trip] : [])],
};

const line = (n: string): Words => ({ zh: `${n} 路`, en: `Bus ${n}` });
const nice = (name: Words, from: string, fare: string, url: string): Line => ({ name, url, text: { zh: `普通公交，从尼斯 ${from} 出发，${fare}，不用订`, en: `Regular bus from ${from} in Nice, ${fare}, no booking` } });
const ZOU = 'https://zou.maregionsud.fr/public/media/file/';
/** How often line 6 runs between 7:30 and 19:30. The operator says nothing about the weeks in between. */
const often = (date: string) => (date < '2026-12-19' || date > '2027-04-06' ? 30 : date <= '2027-01-03' || (date >= '2027-02-08' && date <= '2027-03-05') ? 11 : date <= '2027-01-31' && date >= '2027-01-04' ? 13 : null);
const valley: Line = {
  name: line('6'), url: 'https://www.monaltigo.fr/lignes/6/horaires',
  text: (date) => { const n = often(date); return { zh: `Briançon 火车站到各个雪场村${n ? `，白天约 ${n} 分钟一班` : ''}，上车买票`, en: `Briançon station to all resort villages${n ? `, about every ${n} min by day` : ''}, tickets on board` }; },
};
const oulx: Line = { name: line('76'), url: `${ZOU}2026-11/zou05_ligne_76_serre-che_saison-hiver_2026_2027.pdf`, text: { zh: '意大利 Oulx 高铁站，单程 7.80\u00a0€，要提前买票', en: 'Oulx TGV station in Italy, 7.80\u00a0€ one way, buy before you travel' } };
const grenoble: Line = { name: line('55'), url: 'https://www.reservation-zou-resalp.fr/en/lines/55-briancon-grenoble/', text: { zh: 'Grenoble 长途车站', en: 'Grenoble coach station' } };
const blanches: Line = { name: { zh: 'Navettes Blanches', en: 'Navettes Blanches' }, url: `${ZOU}2026-11/zouler_ligne50_navettes_blanches_2026_2027.pdf`, text: { zh: '马赛机场和 Aix 高铁站，只在部分周末和假期开，21.50\u00a0€，要提前订', en: 'Marseille airport and Aix TGV station, some weekends and holidays only, 21.50\u00a0€, book ahead' } };
const trains: Line = { name: { zh: '火车', en: 'Trains' }, url: 'https://www.sncf-connect.com/en-en/train/route/paris/briancon', text: { zh: '巴黎夜车，马赛和 Valence 方向的区域火车。部分车次会换成大巴', en: 'Night train from Paris, regional trains from Marseille and Valence. Some are replaced by coaches' } };

const VALLEY = 'https://en.chamonix.com/usual-information-services/transports/public-transports', FREE: Words = { zh: '有缆车票免费', en: 'free with a lift pass' };
const ski = (n: number, zh: string, en: string): Line => ({ name: { zh: `滑雪巴士 SKI ${n}`, en: `Ski bus SKI ${n}` }, url: VALLEY, text: { zh: `${zh}，雪场开放期间每天有，${FREE.zh}`, en: `${en}, daily while the ski areas are open, ${FREE.en}` } });
const ski1 = ski(1, 'Le Prarion、Les Houches、Chamonix 到 Les Praz', 'Le Prarion, Les Houches, Chamonix to Les Praz'), ski3 = ski(3, 'Chamonix 到 Le Tour 的直达车', 'direct from Chamonix to Le Tour'), ski15 = ski(15, 'Le Grépon（Chamonix）经 Grands Montets 到 Le Tour', 'Le Grépon in Chamonix to Le Tour by way of Grands Montets');
const ski14: Line = { ...ski(14, '', ''), text: { zh: `Les Planards 经市中心到 Le Brévent，约 20 分钟一班，到 2027 年 3 月 7 日为止，${FREE.zh}`, en: `Les Planards to Le Brévent through the town, about every 20 min, until 7 March 2027, ${FREE.en}` } };
const line1: Line = { name: line('1'), url: VALLEY, text: { zh: 'Le Prarion、Les Houches、Chamonix 到 Les Praz，每天 30 分钟一班，单程 1.70\u00a0€', en: 'Le Prarion, Les Houches, Chamonix to Les Praz, every 30 min daily, 1.70\u00a0€' } };
const line2: Line = { name: line('2'), url: VALLEY, text: { zh: 'Les Bossons 经 Chamonix、Argentière 到 Le Tour，每天有，单程 1.70\u00a0€', en: 'Les Bossons to Le Tour by way of Chamonix and Argentière, daily, 1.70\u00a0€' } };
const express: Line = { name: { zh: '火车 Mont-Blanc Express', en: 'Mont-Blanc Express train' }, url: VALLEY, text: { zh: 'Saint-Gervais-Le Fayet 经 Chamonix、Argentière、Vallorcine 到瑞士 Martigny', en: 'Saint-Gervais-Le Fayet to Martigny in Switzerland by way of Chamonix, Argentière and Vallorcine' } };

/** Stops at the places that the operators publish, read through BusMaps and nice-transports.fr; Prorel and the valley of Chamonix: OpenStreetMap. */
const TRAVEL: Record<string, Travel> = {
  'isola-2000': { bus: isola, halts: [{ kind: 'bus', name: 'Isola 2000 Station', at: [7.15749, 44.1869], lines: [nice(line('92'), 'Les Arboras', '1.70\u00a0€', `${PDF}ligne_92.pdf`)] }] },
  auron: { bus: auron, halts: [{ kind: 'bus', name: 'Auron Station', at: [6.93143, 44.22627], lines: [nice(line('91'), 'Les Arboras', '1.70\u00a0€', `${PDF}ligne_91.pdf`)] }] },
  valberg: { bus: valberg, halts: [{ kind: 'bus', name: 'Valberg Station', at: [6.93114, 44.09501], lines: [nice(line('670'), 'Grand Arénas', '2.50\u00a0€', `${ZOU}2026-11/zou06_ligne670_nice_valberg_novembre_2026.pdf`)] }] },
  'serre-chevalier': { bus: null, halts: [
    { kind: 'train', name: 'Briançon', at: [6.63292, 44.88931], part: 3, lines: [trains, valley, oulx, grenoble] },
    { kind: 'bus', name: 'Prorel', at: [6.63125, 44.89632], part: 3, lines: [valley, blanches] },
    { kind: 'bus', name: 'Chantemerle', at: [6.58844, 44.93371], part: 0, lines: [valley, oulx, grenoble, blanches] },
    { kind: 'bus', name: 'Villeneuve, Prélong', at: [6.55999, 44.94611], part: 1, lines: [valley, oulx, grenoble, blanches] },
    { kind: 'bus', name: 'Le Monêtier, Église', at: [6.50649, 44.97662], part: 2, lines: [valley, oulx, grenoble, blanches] },
  ] },
  'brevent-flegere': { bus: null, halts: [
    { kind: 'bus', name: 'Le Brévent', at: [6.8634, 45.92483], lines: [ski14] },
    { kind: 'bus', name: 'Les Praz Flégère', at: [6.88686, 45.94089], lines: [ski1, ski15, line1] },
    { kind: 'train', name: 'Chamonix-Mont-Blanc', at: [6.87398, 45.92266], lines: [express] },
  ] },
  'grands-montets': { bus: null, halts: [
    { kind: 'bus', name: 'Les Grands Montets', at: [6.92567, 45.97925], lines: [ski(2, 'Chamonix 到 Grands Montets 的直达车', 'direct from Chamonix to Grands Montets'), ski15] },
    { kind: 'train', name: 'Argentière', at: [6.92744, 45.9821], lines: [express] },
  ] },
  balme: { bus: null, halts: [
    { kind: 'bus', name: 'Le Tour', at: [6.94662, 46.00384], lines: [ski3, ski15, line2] },
    { kind: 'train', name: 'Vallorcine', at: [6.93267, 46.03248], lines: [express] },
  ] },
  'les-houches': { bus: null, halts: [
    { kind: 'bus', name: 'Le Prarion', at: [6.78245, 45.89459], lines: [ski1, line1] },
    { kind: 'bus', name: 'Bellevue', at: [6.78957, 45.88965], lines: [ski1, line1] },
  ] },
};

const dayOf = (date: string): Day => ({ date, weekday: new Date(`${date}T12:00:00Z`).getUTCDay(), holiday: isPublicHoliday(date) });
/** Buses are booked until noon of the day before. */
const bookable = (date: string, now: Date) => {
  const last = addDays(date, -1), today = parisDay(now);
  return today < last || (today === last && +now.toLocaleString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }) < 12);
};

/** Ways to a resort by bus and train: the ski bus of the next seven days, and the stops to show on the map. */
export function transit(resort: string, lang: Lang, now = new Date()) {
  const t = TRAVEL[resort];
  if (!t) return null;
  const today = parisDay(now), b = t.bus;
  const days = b ? Array.from({ length: 7 }, (_, i) => dayOf(addDays(today, i))).map((d) => {
    const runs = d.date >= b.from && d.date <= b.to;
    return { date: d.date, holiday: d.holiday, out: runs ? b.out(d) : [], back: runs ? b.back(d) : [], bookable: bookable(d.date, now) };
  }) : [];
  return {
    checked: CHECKED,
    bus: b && { name: b.name, city: lang === 'zh' ? '尼斯' : 'Nice', minutes: b.minutes, single: b.single, both: b.both, book: b.book, timetable: b.timetable, town: b.town, airport: b.airport, ways: b.ways.map((w) => w[lang]), from: b.from, to: b.to, days },
    halts: t.halts.map(({ lines, part = null, ...h }) => ({ ...h, part, lines: lines.map((l) => ({ name: l.name[lang], url: l.url, text: (typeof l.text === 'function' ? l.text(today) : l.text)[lang] })) })),
  };
}
