import { parisDay } from './crowd.ts';
import { expired } from './fresh.ts';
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

const forest = { ages: [[ADULT, '13-69'], [SENIOR, '70+'], [CHILD, '5-12']] as PassSale['ages'], covers: { zh: 'Vars 和 Risoul 是同一张票，两边都能滑', en: 'One pass for Vars and Risoul together' }, rows: [[DAY, [58, 49, 49]], [hours(3), [51, 43, 43]]] as Rates['rows'] };
const VALDISERE = 'https://www.valdisere.com/en/prepare-for-your-stay/buy-my-skipass/', bothSides: PassSale['tips'][number] = { name: both('Tignes - Val d’Isère'), url: VALDISERE, text: { zh: '两边都能滑：成人全天 78\u00a0€，12:45 后 63\u00a0€', en: 'both sides: adult day pass 78\u00a0€, from 12:45 63\u00a0€' } };
const espace = { ages: [[ADULT, '19-64'], [REDUCED, '8-18, 65-74']] as PassSale['ages'], rows: [[DAY, [70, 57]], [hours(4), [63, 51]]] as Rates['rows'] };
const FREE_ESPACE: Words = { zh: '8 岁以下和 75 岁以上免费，要在售票处出示年龄证明。', en: 'Free under 8 and from 75, with proof of age at the ticket office.' };
const PARADISKI = (more: Words, url: string): PassSale['tips'][number] => ({ name: both('Paradiski'), url, text: more });
const VT = 'https://www.valthorens.com/en/ski/forfaits/', COURCHEVEL = 'https://courchevel.com/en/a/courchevel-valley-79642/';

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
  // One trip up, not a ski pass. The list gives no dates for the prices; they are kept to the hours of the winter it names.
  'aiguille-du-midi': {
    name: 'Aiguille du Midi', covers: { zh: 'Chamonix 到山顶的缆车票，不含冰海缆车和 Montenvers 小火车', en: 'The cable car from Chamonix to the top, without the Mer de Glace gondola and the Montenvers train' },
    ages: [[ADULT, '15+'], [CHILD, '5-14']], shop: 'https://aiguilledumidi.montblancnaturalresort.com/en/ticketing', list: 'https://en.chamonix.com/activities/practical-information-about-the-lifts/aiguille-du-midi-cable-car',
    rates: [{ from: '2026-12-19', to: '2027-03-28', dated: false, rows: [[{ zh: '往返', en: 'Return' }, [83, 70.6]], [{ zh: '单程', en: 'One way' }, [61, 51.9]]] }],
    steps: [
      { zh: '要先在网上订好上山的时间。有 Mont Blanc Unlimited 的也要订，免费。', en: 'Book the time of your ride online first. Holders of Mont Blanc Unlimited must book too, free of charge.' },
      { zh: '风大就会停开，出发当天先看官网。冬天下午 3 点是往返的最后一班上山车。', en: 'It stops in strong wind, so look at its website on the day. In winter the last ride up for a return trip is at 3 pm.' },
      { zh: '3 岁以下不能上去，不建议带 5 岁以下的孩子。', en: 'Not for children under 3, and not advised under 5.' },
    ],
    tips: [
      unlimited({ zh: '全天 75\u2060–\u2060104\u00a0€，缆车、冰海缆车和小火车都含，另含霞慕尼各雪区。滑白色山谷用这种', en: '75\u2060–\u2060104\u00a0€ a day with the cable car, the gondola and the train, and all ski areas of Chamonix. The one for the Vallée Blanche' }),
      { name: { zh: '只到中间站 Plan de l’Aiguille', en: 'Plan de l’Aiguille only' }, url: 'https://aiguilledumidi.montblancnaturalresort.com/en/ticketing', text: { zh: '2310 米，往返 24.50\u00a0€', en: '2310 m, return 24.50\u00a0€' } },
      { name: both('Voyage Mer de Glace'), url: 'https://montenversmerdeglace.montblancnaturalresort.com/en/ticketing', text: { zh: '小火车、冰海缆车和冰洞，成人 51.30\u00a0€', en: 'the train, the gondola and the ice cave, adult 51.30\u00a0€' } },
    ],
  },
  'les-houches': {
    ...montBlanc, name: 'Les Houches - Saint-Gervais', shop: HOUCHES, list: HOUCHES,
    covers: { zh: '只含 Les Houches 这一片，Chamonix 其他雪区不能用', en: 'Covers Les Houches only, not the other ski areas of Chamonix' },
    rates: [{ from: '2026-12-12', to: '2027-03-26', dated: true, rows: [[DAY, [[30, 60], [25.5, 51]]], [hours(4), [53.8, 45.7]]] }],
    tips: [unlimited({ zh: '全天 75\u2060–\u2060104\u00a0€，另含 Chamonix 各雪区、Megève 一带和 Aiguille du Midi 缆车', en: '75\u2060–\u2060104\u00a0€ a day, adds the ski areas of Chamonix, the area of Megève and the Aiguille du Midi cable car' })],
  },
  vars: {
    name: 'La Forêt Blanche', covers: forest.covers, ages: forest.ages, shop: 'https://vars.skiperformance.com/', list: 'https://www.vars.com/en/plan-my-trip-to/our-packages-in/ski-passes-and-activities/',
    rates: [{ from: '2026-12-05', to: '2027-04-11', dated: true, rows: forest.rows }],
    steps: [
      { zh: '网上或雪场售票处都能买。', en: 'Buy online or at the ticket office.' },
      { zh: '感应卡不退，可以留着下次充值。', en: 'The hands-free card is not refunded, but can be topped up for a later stay.' },
    ],
    tips: [{ name: { zh: '周五票', en: 'Friday pass' }, url: 'https://www.vars.com/en/plan-my-trip-to/our-packages-in/ski-passes-and-activities/', text: { zh: '成人 46.40\u00a0€，只在网上卖，周三半夜前买', en: 'adult 46.40\u00a0€, online only, bought by midnight on Wednesday' } }],
  },
  risoul: {
    name: 'La Forêt Blanche', covers: forest.covers, ages: forest.ages, shop: 'https://risoul.labellemontagne.com/fr/je-reserve-mon-forfait/', list: 'https://risoul.labellemontagne.com/fr/forfaits/',
    rates: [{ from: '2026-12-12', to: '2027-04-11', dated: false, rows: forest.rows }],
    steps: [
      { zh: '网上或雪场售票处都能买。在 Risoul 买的票只能从 Risoul 这边开始用。', en: 'Buy online or at the resort. A pass bought from Risoul must first be used on the Risoul side.' },
      { zh: '另加一张 2\u00a0€ 的感应卡，不退，可以反复充值。', en: 'Add a hands-free card for 2\u00a0€: not refunded, and can be topped up again.' },
    ],
    tips: [{ name: { zh: '学生票', en: 'Student pass' }, url: 'https://risoul.labellemontagne.com/fr/forfaits/forfait-etudiant/', text: { zh: '18 到 24 岁，全天 46.40\u00a0€，只在网上卖', en: 'aged 18 to 24, 46.40\u00a0€ a day, online only' } }],
  },
  'val-d-allos': {
    name: 'La Foux - Espace Lumière', covers: { zh: '含相连的 Pra Loup，不含 Le Seignus', en: 'Includes Pra Loup next door, but not Le Seignus' }, shop: 'https://www.valdallos.ski/fr/', list: 'https://www.valdallos.com/skipass.html',
    ages: [[ADULT, '18-64'], [{ zh: '学生、长者', en: 'Student, senior' }, '18-25, 65-74'], [CHILD, '5-17']],
    rates: [{ from: '2026-12-12', to: '2027-04-04', dated: false, rows: [[DAY, [51, 47.5, 44]]] }],
    steps: [
      { zh: '网上买好，在 La Foux 的售票处或自助机取；也可以到场再买。', en: 'Buy online and collect at La Foux, or buy there.' },
      { zh: '必须有感应卡，3\u00a0€，不退，可以反复充值。', en: 'A hands-free card is required: 3\u00a0€, not refunded, and can be topped up again.' },
    ],
    tips: [{ name: both('Le Seignus'), url: 'https://www.seignus-allos.fr/fr/', text: { zh: '山下 Allos 的另一片小雪场，单独卖票，成人全天 35\u00a0€', en: 'a small ski area lower down at Allos with its own pass, adult 35\u00a0€ a day' } }],
  },
  'puy-saint-vincent': {
    name: 'Puy-Saint-Vincent', covers: { zh: '整个雪场', en: 'The whole resort' }, shop: 'https://www.puysaintvincent.com/en/my-ski-pass', list: 'https://www.puysaintvincent.com/wp-content/uploads/2026/11/tarifs-hiver-2026-2027.pdf',
    ages: [[ADULT, '18-66'], [{ zh: '青少年、长者', en: 'Junior, senior' }, '12-17, 67-74'], [CHILD, '5-11']],
    rates: [
      { from: '2026-12-19', to: '2027-03-26', dated: true, rows: [[DAY, [44, 40, 33]], [hours(4), [39, 35, 29]]] },
    ],
    steps: [
      { zh: '网上或雪场售票处都能买。', en: 'Buy online or at the ticket office.' },
      { zh: '第一次买另加一张 2\u00a0€ 的感应卡，不退，可以反复充值。', en: 'The first time, add a hands-free card for 2\u00a0€: not refunded, and can be topped up again.' },
    ],
    tips: [
      { name: { zh: '季末优惠', en: 'End of season' }, url: 'https://www.puysaintvincent.com/en/my-ski-pass', text: { zh: '3 月 27 日到 4 月 3 日减 25%，之后到 4 月 11 日减 35%', en: '25% off from 27 March to 3 April, 35% off after that until 11 April' } },
      { name: { zh: '5 岁以下和 75 岁以上', en: 'Under 5 and from 75' }, url: 'https://www.puysaintvincent.com/en/my-ski-pass', text: { zh: '免费，但要付 5\u00a0€ 办个人卡，只在售票处凭证件办', en: 'free, with a personal card for 5\u00a0€ from the ticket office on proof of age' } },
    ],
  },
  'val-thorens': {
    name: 'Val Thorens - Orelle', covers: { zh: '含 Orelle，不含三峡谷其他雪场', en: 'Includes Orelle, but not the rest of the Three Valleys' }, shop: 'https://ski.valthorens.com/trouver-votre-forfait/', list: `${VT}forfait-journee/`,
    ages: [[ADULT, '18-74'], [CHILD, '5-17'], [SENIOR, '75+']],
    rates: [
      { from: '2026-11-21', to: '2026-12-18', dated: true, rows: [[DAY, [66.1, 54.2, 16.5]], [hours(4), [58.9, 48.2, 14.7]]] },
      { from: '2026-12-19', to: '2027-05-02', dated: true, rows: [[DAY, [73.5, 60.2, 18.3]], [hours(4), [65.5, 53.7, 16.3]]] },
    ],
    steps: [
      { zh: '网上或雪场售票处都能买。4 小时票从第一次刷卡算起。', en: 'Buy online or at the ticket office. Four hours count from the first lift.' },
      { zh: '5 岁以下免费，要到售票处领，带年龄证明和照片。', en: 'Under 5 free: collect the pass at the ticket office with proof of age and a photo.' },
    ],
    tips: [
      { name: { zh: '三峡谷通票', en: 'Three Valleys' }, url: `${VT}forfait-journee/`, text: { zh: '成人全天 84.20\u00a0€（12 月 19 日到 4 月 9 日），能滑到 Courchevel', en: 'adult day pass 84.20\u00a0€ (19 December to 9 April), reaches Courchevel' } },
      { name: { zh: '周六优惠', en: 'Saturdays' }, url: 'https://ski.valthorens.com/en/saturday-val-thorens-orelle/', text: { zh: '网上便宜 10%，周五半夜前买', en: '10% less online, bought by midnight on Friday' } },
    ],
  },
  tignes: {
    name: 'Tignes', covers: { zh: '只含 Tignes 这一边', en: 'Covers the side of Tignes only' }, ages: espace.ages, shop: 'https://www.skipass-tignes.com/en/', list: 'https://public.tignes.net/TIGNES.NET/TARIFS/TARIFS_FORFAITS_HIVER.pdf',
    rates: [{ from: '2026-12-12', to: '2027-04-23', dated: true, rows: espace.rows }],
    steps: [{ zh: '网上或雪场售票处都能买。', en: 'Buy online or at the ticket office.' }, FREE_ESPACE], tips: [bothSides],
  },
  'val-d-isere': {
    name: 'Val d’Isère', covers: { zh: '只含 Val d’Isère 这一边', en: 'Covers the side of Val d’Isère only' }, ages: espace.ages, shop: 'https://www.valdisere.ski/en/skipass-prices', list: VALDISERE,
    rates: [{ from: '2026-12-12', to: '2027-04-23', dated: true, rows: espace.rows }, { from: '2027-04-24', to: '2027-05-02', dated: true, rows: [[DAY, [60, 50]], [hours(4), [54, 44]]] }],
    steps: [{ zh: '网上买，充进已有的卡，或到售票处、游客中心取。卡不收钱，丢了要付 10\u00a0€。', en: 'Buy online onto a card you have, or collect one at a sales point or the tourist office. The card is free; a lost one costs 10\u00a0€.' }, FREE_ESPACE], tips: [bothSides],
  },
  'les-arcs': {
    name: 'Les Arcs - Peisey-Vallandry', covers: { zh: '含从 Bourg-Saint-Maurice 上山的缆索火车，不含 La Plagne', en: 'Includes the funicular from Bourg-Saint-Maurice, but not La Plagne' }, shop: 'https://www.lesarcs-peiseyvallandry.com/en/forfaits_offre', list: 'https://www.lesarcs-peiseyvallandry.com/en/pass-classique',
    ages: [[ADULT, '13-64'], [REDUCED, '5-12, 65-74']], rates: [{ from: '2026-12-19', to: '2027-04-16', dated: true, rows: [[DAY, [71, 57]], [hours(4), [57, 46]]] }],
    steps: [
      { zh: '网上或雪场售票处都能买。网上买的，第一天的 7 天前可以免费改或取消，特价票除外。', en: 'Buy online or at a sales office. Online orders can be changed or cancelled free of charge up to 7 days before, except special offers.' },
      { zh: '5 岁以下免费；75 岁以上 10\u00a0€，只在售票处，要年龄证明。', en: 'Free under 5; from 75, 10\u00a0€ at the sales office with proof of age.' },
    ],
    tips: [PARADISKI({ zh: '另含 La Plagne，成人全天 78\u00a0€', en: 'adds La Plagne, adult day pass 78\u00a0€' }, 'https://www.lesarcs-peiseyvallandry.com/en/pass-essentiel')],
  },
  'la-plagne': {
    name: null, covers: { zh: '不含 Les Arcs', en: 'Does not cover Les Arcs' }, shop: 'https://www.skipass-laplagne.com/en/1day-passes', list: 'https://www.skipass-laplagne.com/en/tarifs',
    ages: [[ADULT, '13-64'], [CHILD, '5-12']], rates: [{ from: '2026-12-12', to: '2027-04-24', dated: true, rows: [[DAY, [72, 58]], [hours(4), [58, 47]]] }],
    steps: [
      { zh: '网上买，充进已有的卡，或到雪场售票处取。', en: 'Buy online onto a card you have, or collect it at a sales point in the resort.' },
      { zh: '第一次买加 1\u00a0€ 的卡，不退，可以反复充值。', en: 'The first time, add 1\u00a0€ for the card: not refunded, and can be topped up again.' },
    ],
    tips: [
      { name: { zh: '周六票', en: 'Samedi Je Skie' }, url: 'https://www.skipass-laplagne.com/en/1day-passes', text: { zh: '44\u00a0€，只在网上卖，前一天半夜前买', en: 'Saturdays, 44\u00a0€, online only, bought by midnight the day before' } },
      PARADISKI({ zh: '另含 Les Arcs，成人全天 78\u00a0€，到 4 月 17 日为止', en: 'adds Les Arcs, adult day pass 78\u00a0€, until 17 April' }, 'https://www.skipass-laplagne.com/en/tarifs'),
    ],
  },
  courchevel: {
    name: 'Courchevel', covers: { zh: '只含 Courchevel 山谷，不含三峡谷其他雪场', en: 'Covers the valley of Courchevel, not the rest of the Three Valleys' }, shop: 'https://www.skipasscourchevel.com/en', list: COURCHEVEL,
    ages: [[ADULT, ''], [CHILD, '']],
    rates: [
      { from: '2026-12-05', to: '2026-12-11', dated: true, rows: [[DAY, [61.6, 50.4]], [hours(4), [52.8, 43.2]]] },
      { from: '2026-12-12', to: '2026-12-18', dated: true, rows: [[DAY, [69.3, 56.7]], [hours(4), [59.4, 48.6]]] },
      { from: '2026-12-19', to: '2027-04-09', dated: true, rows: [[DAY, [77, 63.1]], [hours(4), [66, 54]]] },
      { from: '2027-04-10', to: '2027-04-18', dated: true, rows: [[DAY, [53.9, 44.1]], [hours(4), [46.2, 37.8]]] },
    ],
    steps: [{ zh: '网上或雪场售票处都能买。', en: 'Buy online or at the ticket office.' }, { zh: '5 岁以下和 75 岁以上免费。', en: 'Free under 5 and over 75.' }],
    tips: [{ name: { zh: '三峡谷通票', en: 'Three Valleys' }, url: 'https://www.les3vallees.com/en/skipass/adult-1-day-solo-pass', text: { zh: '能滑到 Méribel 和 Val Thorens', en: 'reaches Méribel and Val Thorens' } }],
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
    checked: PASSES_CHECKED, expired: expired(PASSES_CHECKED, 'pass', now), name: s.name, covers: s.covers?.[lang] ?? null, shop: s.shop, list: s.list,
    ages: s.ages.map(([group, years]) => ({ group: group[lang], years: years.replaceAll('-', '\u2060–\u2060') })),
    rates: r ? { to: r.dated ? r.to : null, rows: r.rows.map(([name, prices]) => ({ name: name[lang], prices: prices.map(priceText) })) } : null,
    steps: s.steps.map((x) => x[lang]),
    tips: s.tips.map((t) => ({ name: t.name[lang], text: t.text[lang], url: t.url })),
  };
}
