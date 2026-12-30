import { addDays, isPublicHoliday, parisDay } from './crowd.ts';
import { expired } from './fresh.ts';
import type { Lang } from './text.ts';
import type { LonLat, Sourced, Trains } from './types.ts';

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
interface Halt { kind: 'bus' | 'train'; name: string; at: LonLat; /** Entrance in whose part of the resort it is. */ part?: number; /** Code of the station in the timetable of the railways. */ uic?: string; lines: Line[] }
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

const zouLine = (n: string, file: string, zh: string, en: string): Line => ({ name: line(n), url: `${ZOU}${file}`, text: { zh, en } });
const WINTER_DAYS: Words = { zh: '2026 年 12 月 12 日到 2027 年 4 月 4 日，12 月 14 到 18 日和 3 月 30 日到 4 月 2 日停开。2.20\u00a0€，上车买 2.60\u00a0€', en: '12 December 2026 to 4 April 2027, except 14 to 18 December and 30 March to 2 April. 2.20\u00a0€, or 2.60\u00a0€ on board' };
const toVars = zouLine('571', '2026-11/zou05_ligne_571-mont-dauphin_vars_hiver-2026-2027_0.pdf', `Mont-Dauphin 火车站经 Guillestre，约 45 分钟，${WINTER_DAYS.zh}`, `Mont-Dauphin station by way of Guillestre, about 45 min, ${WINTER_DAYS.en}`);
const toRisoul = zouLine('570', '2026-11/zou05_ligne_570_montdauphin_risoul_hiver-2026-2027v2.pdf', `Mont-Dauphin 火车站，${WINTER_DAYS.zh}`, `Mont-Dauphin station, ${WINTER_DAYS.en}`);
const guillestre: Line = { name: { zh: '免费滑雪班车', en: 'Free ski shuttle' }, url: 'https://www.risoul.com/risoul/navettes-gratuites-guillestre-risoul.html', text: { zh: '山下的 Guillestre 到雪场，2026 年 12 月 19 日到 2027 年 3 月 29 日', en: 'from Guillestre in the valley, 19 December 2026 to 29 March 2027' } };
const toPuy = zouLine('543', '2026-11/zou05_ligne_543_l-argentiere-pelvoux-vallouise_hiver_0.pdf', 'L’Argentière-les-Écrins 火车站，2026 年 12 月 19 日到 2027 年 3 月 28 日，2.20\u00a0€，上车买 2.60\u00a0€', 'L’Argentière-les-Écrins station, 19 December 2026 to 28 March 2027, 2.20\u00a0€, or 2.60\u00a0€ on board');
const toAllos = zouLine('430', '2026-08/ligne430_allos_st-andre-les-alpes.pdf', 'Saint-André-les-Alpes 火车站，接尼斯和 Digne 方向的小火车，2.20\u00a0€，上车买 2.60\u00a0€。冬季哪几班上到 La Foux，以时刻表为准', 'Saint-André-les-Alpes station, for the trains of Nice and Digne, 2.20\u00a0€, or 2.60\u00a0€ on board. See the timetable for the runs that reach La Foux in winter');
const ALTIBUS = 'https://www.altibus.com/en/les-fiches-horaires/';
const altibus = (n: string, zh: string, en: string, until: Words): Line => ({ name: line(n), url: ALTIBUS, text: { zh: `${zh}，${until.zh}，网上提前订更便宜`, en: `${en}, ${until.en}, cheaper when booked online ahead` } });
const TARENTAISE: Words = { zh: '2026 年 12 月 1 日到 2027 年 5 月 2 日', en: '1 December 2026 to 2 May 2027' }, PLAGNE: Words = { zh: '2026 年 12 月 12 日到 2027 年 4 月 24 日', en: '12 December 2026 to 24 April 2027' };
const s82 = altibus('S82', 'Bourg-Saint-Maurice 火车站，约 45 分钟', 'Bourg-Saint-Maurice station, about 45 min', TARENTAISE), s83 = altibus('S83', 'Bourg-Saint-Maurice 火车站', 'Bourg-Saint-Maurice station', TARENTAISE);
const s65 = altibus('S65', 'Moûtiers 火车站', 'Moûtiers station', { zh: '2026 年 12 月 5 日到 2027 年 4 月 18 日', en: '5 December 2026 to 18 April 2027' });
const funicular: Line = { name: { zh: '缆索火车', en: 'Funicular' }, url: 'https://www.lesarcs.com/en/practical-guide-les-arcs/les-arcs-funicular', text: { zh: 'Bourg-Saint-Maurice 火车站上来 7 分钟，2026 年 12 月 12 日到 2027 年 4 月 25 日，每天 7:30 到 21:00，周五周六更晚。坐火车来的，凭车票免费往返', en: '7 min up from Bourg-Saint-Maurice station, 12 December 2026 to 25 April 2027, daily 7:30 to 21:00, later on Fridays and Saturdays. Free there and back with a train ticket' } };

/** Stops at the places that the operators publish, read through BusMaps and nice-transports.fr; all others: OpenStreetMap. */
const TRAVEL: Record<string, Travel> = {
  'isola-2000': { bus: isola, halts: [{ kind: 'bus', name: 'Isola 2000 Station', at: [7.15749, 44.1869], lines: [nice(line('92'), 'Les Arboras', '1.70\u00a0€', `${PDF}ligne_92.pdf`)] }] },
  auron: { bus: auron, halts: [{ kind: 'bus', name: 'Auron Station', at: [6.93143, 44.22627], lines: [nice(line('91'), 'Les Arboras', '1.70\u00a0€', `${PDF}ligne_91.pdf`)] }] },
  valberg: { bus: valberg, halts: [{ kind: 'bus', name: 'Valberg Station', at: [6.93114, 44.09501], lines: [nice(line('670'), 'Grand Arénas', '2.50\u00a0€', `${ZOU}2026-11/zou06_ligne670_nice_valberg_novembre_2026.pdf`)] }] },
  'serre-chevalier': { bus: null, halts: [
    { kind: 'train', name: 'Briançon', uic: '87763607', at: [6.63292, 44.88931], part: 3, lines: [trains, valley, oulx, grenoble] },
    { kind: 'bus', name: 'Prorel', at: [6.63125, 44.89632], part: 3, lines: [valley, blanches] },
    { kind: 'bus', name: 'Chantemerle', at: [6.58844, 44.93371], part: 0, lines: [valley, oulx, grenoble, blanches] },
    { kind: 'bus', name: 'Villeneuve, Prélong', at: [6.55999, 44.94611], part: 1, lines: [valley, oulx, grenoble, blanches] },
    { kind: 'bus', name: 'Le Monêtier, Église', at: [6.50649, 44.97662], part: 2, lines: [valley, oulx, grenoble, blanches] },
  ] },
  'brevent-flegere': { bus: null, halts: [
    { kind: 'bus', name: 'Le Brévent', at: [6.8634, 45.92483], lines: [ski14] },
    { kind: 'bus', name: 'Les Praz Flégère', at: [6.88686, 45.94089], lines: [ski1, ski15, line1] },
    { kind: 'train', name: 'Chamonix-Mont-Blanc', uic: '87746784', at: [6.87398, 45.92266], lines: [express] },
  ] },
  'aiguille-du-midi': { bus: null, halts: [
    { kind: 'bus', name: 'Chamonix Sud', at: [6.86718, 45.91722], lines: [line1, line2, ski3, ski14, ski15] },
    { kind: 'train', name: 'Aiguille du Midi', uic: '87462085', at: [6.86672, 45.91993], lines: [express] },
    { kind: 'train', name: 'Chamonix-Mont-Blanc', uic: '87746784', at: [6.87398, 45.92266], lines: [express] },
  ] },
  'grands-montets': { bus: null, halts: [
    { kind: 'bus', name: 'Les Grands Montets', at: [6.92567, 45.97925], lines: [ski(2, 'Chamonix 到 Grands Montets 的直达车', 'direct from Chamonix to Grands Montets'), ski15] },
    { kind: 'train', name: 'Argentière', uic: '87746859', at: [6.92744, 45.9821], lines: [express] },
  ] },
  balme: { bus: null, halts: [
    { kind: 'bus', name: 'Le Tour', at: [6.94662, 46.00384], lines: [ski3, ski15, line2] },
    { kind: 'train', name: 'Vallorcine', uic: '87746875', at: [6.93267, 46.03248], lines: [express] },
  ] },
  'les-houches': { bus: null, halts: [
    { kind: 'bus', name: 'Le Prarion', at: [6.78245, 45.89459], lines: [ski1, line1] },
    { kind: 'bus', name: 'Bellevue', at: [6.78957, 45.88965], lines: [ski1, line1] },
  ] },
  vars: { bus: null, halts: [
    { kind: 'bus', name: 'Vars, Les Claux', at: [6.68257, 44.56987], lines: [toVars, blanches] },
    { kind: 'bus', name: 'Vars, Sainte-Marie', at: [6.68942, 44.59302], lines: [toVars, blanches] },
  ] },
  risoul: { bus: null, halts: [{ kind: 'bus', name: 'Risoul Station', at: [6.63403, 44.62339], lines: [toRisoul, guillestre, blanches] }] },
  'val-d-allos': { bus: null, halts: [{ kind: 'bus', name: 'La Foux, Gare routière', at: [6.57043, 44.28779], lines: [toAllos, blanches] }] },
  'puy-saint-vincent': { bus: null, halts: [{ kind: 'bus', name: 'Puy-Saint-Vincent 1600', at: [6.48552, 44.81934], lines: [toPuy, blanches] }, { kind: 'bus', name: 'Puy-Saint-Vincent 1400, Saint-Roch', at: [6.49769, 44.82747], lines: [toPuy] }] },
  'val-thorens': { bus: null, halts: [{ kind: 'bus', name: 'Val Thorens, Place des Arolles', at: [6.5799, 45.298], lines: [altibus('S63', 'Moûtiers 火车站', 'Moûtiers station', { zh: '2026 年 11 月 21 日到 2027 年 5 月 2 日', en: '21 November 2026 to 2 May 2027' })] }] },
  tignes: { bus: null, halts: [
    { kind: 'bus', name: 'Tignes Le Lac', at: [6.90742, 45.46952], lines: [s83] },
    { kind: 'bus', name: 'Tignes Val Claret', at: [6.89788, 45.45303], lines: [s83] },
    { kind: 'bus', name: 'Tignes 1800', at: [6.92723, 45.4956], lines: [s83] },
  ] },
  'val-d-isere': { bus: null, halts: [{ kind: 'bus', name: 'Val d’Isère, Gare routière', at: [6.97706, 45.45049], lines: [s82] }, { kind: 'bus', name: 'La Daille', at: [6.96575, 45.45979], lines: [s82] }] },
  'les-arcs': { bus: null, halts: [{ kind: 'train', name: 'Arc 1600, Funiculaire', at: [6.79501, 45.59735], lines: [funicular] }] },
  'la-plagne': { bus: null, halts: [
    { kind: 'bus', name: 'Plagne Centre', at: [6.67557, 45.50679], lines: [altibus('S71', 'Aime 火车站', 'Aime station', PLAGNE)] },
    { kind: 'bus', name: 'Montalbert', at: [6.63846, 45.53527], lines: [altibus('S70', 'Aime 火车站', 'Aime station', PLAGNE)] },
  ] },
  courchevel: { bus: null, halts: [{ kind: 'bus', name: 'Courchevel 1850', at: [6.63418, 45.4151], lines: [s65] }] },
};

/** The stations whose trains are read, see scripts/trains.ts. */
export const STATIONS = [...new Set(Object.values(TRAVEL).flatMap((t) => t.halts.flatMap((h) => h.uic ?? [])))];
export const stationsOf = (resort: string) => TRAVEL[resort]?.halts.flatMap((h) => h.uic ?? []) ?? [];
/** Planned trains change from day to day, for works and strikes, so a list that is no longer renewed soon misleads. */
const TRAINS_GOOD = 2 * 86_400_000;
function trainsAt(uic: string | undefined, trains: Sourced<Trains> | undefined, now: Date) {
  if (!uic || !trains?.ok) return null;
  const at = trains.reportedAt ?? trains.readAt, days = trains.data.stations[uic]?.filter((d) => d.date >= parisDay(now)) ?? [];
  return days.length ? { at, expired: +now - Date.parse(at) > TRAINS_GOOD, days } : null;
}

const dayOf = (date: string): Day => ({ date, weekday: new Date(`${date}T12:00:00Z`).getUTCDay(), holiday: isPublicHoliday(date) });
/** Buses are booked until noon of the day before. */
const bookable = (date: string, now: Date) => {
  const last = addDays(date, -1), today = parisDay(now);
  return today < last || (today === last && +now.toLocaleString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }) < 12);
};

/** Ways to a resort by bus and train: the ski bus of the next seven days, and the stops to show on the map. */
export function transit(resort: string, lang: Lang, now = new Date(), trains?: Sourced<Trains>) {
  const t = TRAVEL[resort];
  if (!t) return null;
  const today = parisDay(now), b = t.bus;
  const days = b ? Array.from({ length: 7 }, (_, i) => dayOf(addDays(today, i))).map((d) => {
    const runs = d.date >= b.from && d.date <= b.to;
    return { date: d.date, holiday: d.holiday, out: runs ? b.out(d) : [], back: runs ? b.back(d) : [], bookable: bookable(d.date, now) };
  }) : [];
  return {
    checked: CHECKED, expired: expired(CHECKED, 'transit', now),
    bus: b && { name: b.name, city: lang === 'zh' ? '尼斯' : 'Nice', minutes: b.minutes, single: b.single, both: b.both, book: b.book, timetable: b.timetable, town: b.town, airport: b.airport, ways: b.ways.map((w) => w[lang]), from: b.from, to: b.to, days },
    halts: t.halts.map(({ lines, part = null, uic, ...h }) => ({ ...h, part, trains: trainsAt(uic, trains, now), lines: lines.map((l) => ({ name: l.name[lang], url: l.url, text: (typeof l.text === 'function' ? l.text(today) : l.text)[lang] })) })),
  };
}
