import { parisDay } from './crowd.ts';
import type { Lang } from './text.ts';

/** Copied by hand from the price lists and shops of the lift companies for the winter of 2026-27, see DATA.md. Nothing here is live. */
export const PASSES_CHECKED = '2026-12-25';

type Words = Record<Lang, string>;
/** Euros. Two numbers: the shop moves the price between them. */
type Price = number | [number, number];
/** `dated`: the price list itself says until when. */
interface Rates { from: string; to: string; dated: boolean; rows: [name: Words, prices: Price[]][] }
interface PassSale {
  /** Name of the pass, where it is not simply that of the resort. */
  name: string | null;
  /** What it covers, where that is easy to get wrong. */
  covers: Words | null;
  ages: [group: Words, years: string][]; rates: Rates[];
  shop: string; list: string;
  /** How to buy it, step by step. */
  steps: Words[];
  /** Ways to pay less, and other passes. */
  tips: { name: Words; text: Words; url: string }[];
}

const both = (s: string): Words => ({ zh: s, en: s });
const ADULT: Words = { zh: '成人', en: 'Adult' }, CHILD: Words = { zh: '儿童', en: 'Child' }, SENIOR: Words = { zh: '长者', en: 'Senior' }, REDUCED: Words = { zh: '优惠', en: 'Reduced' };
const DAY: Words = { zh: '全天', en: '1 day' }, hours = (n: number): Words => ({ zh: `${n} 小时`, en: `${n} hours` }), after = (time: string): Words => ({ zh: `${time} 后`, en: `From ${time}` });
const WINTER = { from: '2026-12-05', to: '2027-04-18' };

/** Isola 2000 and Auron have the same company, prices and rules, but each its own shop. */
const mercantour = (shop: string, list: string, dated: boolean): PassSale => ({
  name: null, covers: null, shop, list,
  ages: [[ADULT, '26-61'], [REDUCED, '12-25, 62-71'], [CHILD, '5-11']],
  rates: [{ ...WINTER, dated, rows: [[DAY, [44, 37, 33.7]], [after('12:30'), [35.2, 29.6, 27]]] }],
  steps: [
    { zh: '网上买的单日票不用选日期，这个雪季哪天用都行。', en: 'A day pass bought online has no date: use it on any day of the season.' },
    { zh: '第一次买要加一张 2\u00a0€ 的感应卡，第二天起在雪场售票处取；选自助机取的，当天就行。', en: 'The first time, add a hands-free card for 2\u00a0€. Collect it at the ticket office from the next day, or from a machine on the same day.' },
    { zh: '已经有卡的，网上充值，15 分钟后就能刷卡上缆车。', en: 'With a card from before, top it up online; it works 15 minutes later.' },
  ],
  tips: [{ name: both('Nice Price évo'), url: shop, text: { zh: '只在网上提前卖的单日票，价格随需求变，日期定了不能改', en: 'day pass sold online in advance; the price moves with demand and the date cannot be changed' } }],
});

const SHOP = 'montblancnaturalresort.com/en/ticketing/', UNLIMITED = `https://www.${SHOP}montblanc-unlimited`, LE_PASS = `https://domaineschamonix.${SHOP}chamonix-lepass`, HOUCHES = `https://leshouches.${SHOP}houches-saint-gervais-pass`;
const montBlanc = { ages: [[ADULT, '15-64'], [REDUCED, '5-14, 65-79']] as PassSale['ages'], steps: [
  { zh: '先选好日期再买。网上的全天票价每天不同，早买一般更便宜。', en: 'Choose the day, then buy. The online price differs from day to day, and early is usually cheaper.' },
  { zh: '必须有感应卡，3\u00a0€，不退，可以反复充值。', en: 'A hands-free card is required: 3\u00a0€, not refunded, and can be topped up again.' },
  { zh: '网上订的在雪场的 Pick-Up Box 自助机取。', en: 'Collect online orders from a Pick-Up Box, a machine at the resort.' },
] };
const unlimited = (more: Words) => ({ name: both('Mont Blanc Unlimited'), url: UNLIMITED, text: more });
const lePass: PassSale = {
  ...montBlanc, name: 'Chamonix Le Pass', shop: LE_PASS, list: LE_PASS,
  covers: { zh: 'Brévent-Flégère、Grands Montets（山顶除外）和 Balme 都能滑，不含 Les Houches', en: 'Covers Brévent-Flégère, Grands Montets (not its summit) and Balme, but not Les Houches' },
  rates: [{ from: '2026-12-19', to: '2027-04-09', dated: true, rows: [[DAY, [[49, 76.5], [41.7, 65]]], [hours(4), [66.5, 56.5]]] }],
  tips: [unlimited({ zh: '全天 75\u2060–\u2060104\u00a0€，另含 Les Houches、Megève 一带和 Aiguille du Midi 缆车', en: '75\u2060–\u2060104\u00a0€ a day, adds Les Houches, the area of Megève and the Aiguille du Midi cable car' })],
};

const SALES: Record<string, PassSale> = {
  'isola-2000': mercantour('https://www.isola2000-skipass.com/en/', 'https://isola2000.com/en/ski-pass/', true),
  auron: mercantour('https://www.auron-skipass.com/en/', 'https://hiver.auron.com/forfaits-de-ski/', false),
  valberg: {
    name: null, covers: null, shop: 'https://valberg.axess.shop/fr/Products/Tickets/', list: 'https://www.valberg.com/app/uploads/2024/03/valberg-tarifs-forfaits-hiver26-27-2.pdf',
    ages: [[ADULT, '16-61'], [{ zh: '学生、长者', en: 'Student, senior' }, '62-69'], [CHILD, '5-15']],
    rates: [{ ...WINTER, dated: false, rows: [[DAY, [39, 31, 23]], [after('11:00'), [35, 27, 20.5]], [after('15:00'), [19, 14.5, 11]]] }],
    steps: [
      { zh: '网上或雪场售票处都能买。', en: 'Buy online or at the ticket office.' },
      { zh: '必须有感应卡，3\u00a0€，可以反复充值；已经有卡的，网上直接充。', en: 'A hands-free card is required: 3\u00a0€. It can be topped up online.' },
      { zh: '雪道没开全时，售票处可能有临时特价，网上没有。出发前看一眼售票页顶部。', en: 'While few pistes are open the ticket office may sell at a special price that is not online. The top of the shop page says so.' },
    ],
    tips: [{ name: both('Jack’Pote'), url: 'https://valberg.axess.shop/fr/Products/Tickets/', text: { zh: '两人全天共 58.50\u00a0€，只在网上卖，限周一到周五，学校假期和公共假期除外', en: 'two day passes for 58.50\u00a0€, online only, Monday to Friday outside school and public holidays' } }],
  },
  'serre-chevalier': {
    name: null, covers: { zh: '四个片区都能滑', en: 'Covers all four parts of the resort' }, shop: 'https://www.serrechevalier-pass.com/en/price-list', list: 'https://www.serrechevalier-pass.com/fr/grille-tarifaire',
    ages: [[ADULT, '12-64'], [SENIOR, '65-74'], [CHILD, '6-11']],
    rates: [
      { from: '2026-12-19', to: '2027-03-26', dated: true, rows: [[DAY, [68, 62, 56]], [hours(3), [58, 53, 47.5]]] },
      { from: '2027-03-27', to: '2027-04-04', dated: true, rows: [[DAY, [54.5, 49.5, 44.5]], [hours(3), [46.5, 42.5, 38]]] },
    ],
    steps: [
      { zh: '网上和售票处同价，网上买的在第一天生效前可以免费取消。', en: 'The price is the same online and at the desk. Online orders can be cancelled free of charge until the first day.' },
      { zh: '有旧卡的，网上输入卡背面的号码充值，不用排队。', en: 'With an old card, enter the number on its back online to top it up, and skip the queue.' },
      { zh: '没有卡的，在各片区缆车站旁的自助机，凭订单号和邮箱取。', en: 'Without one, collect it from a machine near the main lifts of each part, with the order number and your email.' },
    ],
    tips: [{ name: { zh: '只滑 Briançon 一片', en: 'Briançon only' }, url: 'https://www.serrechevalier-pass.com/en/price-list', text: { zh: '成人全天 49\u00a0€，到 2027 年 4 月 4 日为止', en: 'adult day pass 49\u00a0€, until 4 April 2027' } }],
  },
  'brevent-flegere': lePass, 'grands-montets': lePass, balme: lePass,
  'les-houches': {
    ...montBlanc, name: 'Les Houches - Saint-Gervais', shop: HOUCHES, list: HOUCHES,
    covers: { zh: '只含 Les Houches 这一片，Chamonix 其他雪区不能用', en: 'Covers Les Houches only, not the other ski areas of Chamonix' },
    rates: [{ from: '2026-12-12', to: '2027-03-26', dated: true, rows: [[DAY, [[30, 60], [25.5, 51]]], [hours(4), [53.8, 45.7]]] }],
    tips: [unlimited({ zh: '全天 75\u2060–\u2060104\u00a0€，另含 Chamonix 各雪区、Megève 一带和 Aiguille du Midi 缆车', en: '75\u2060–\u2060104\u00a0€ a day, adds the ski areas of Chamonix, the area of Megève and the Aiguille du Midi cable car' })],
  },
};

const euro = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const priceText = (p: Price) => (typeof p === 'number' ? euro(p) : p.map(euro).join('\u2060–\u2060'));

/** The lift pass of a resort: what it costs in this part of the season, and how to buy it. `rates` is null when no price was checked for today. */
export function passes(resort: string, lang: Lang, now = new Date()) {
  const s = SALES[resort];
  if (!s) return null;
  const today = parisDay(now), r = s.rates.find((x) => today >= x.from && today <= x.to);
  return {
    checked: PASSES_CHECKED, name: s.name, covers: s.covers?.[lang] ?? null, shop: s.shop, list: s.list,
    ages: s.ages.map(([group, years]) => ({ group: group[lang], years: years.replaceAll('-', '\u2060–\u2060') })),
    rates: r ? { to: r.dated ? r.to : null, rows: r.rows.map(([name, prices]) => ({ name: name[lang], prices: prices.map(priceText) })) } : null,
    steps: s.steps.map((x) => x[lang]),
    tips: s.tips.map((t) => ({ name: t.name[lang], text: t.text[lang], url: t.url })),
  };
}
