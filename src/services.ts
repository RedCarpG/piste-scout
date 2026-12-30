import { expired } from './fresh.ts';
import type { Lang } from './text.ts';
import type { LonLat } from './types.ts';

/** Shops that rent boards and skis, and what else there is to do. Copied by hand from the pages of the tourist offices, see DATA.md. Nothing here is live. */
export const SERVICES_CHECKED = '2026-12-30';

type Words = Record<Lang, string>;
/** What an entry is, for programs: these words stay the same in every language. */
export type ServiceKind = 'rental' | 'sledging' | 'dog-sled' | 'snowmobile' | 'ice-driving' | 'snowshoe' | 'yooner' | 'night-skiing' | 'snow-volley' | 'games' | 'playground' | 'cinema' | 'spa';
/** `at` is null where no page gives the place. No prices: they change, and the link leads to them. */
interface Entry { name: string | Words; kind: ServiceKind; at: LonLat | null; url: string; text: Words }
interface Services { rental: Entry[]; activities: Entry[]; note: Words | null }

const ISOLA = 'https://isola2000.com/', SHOPS = `${ISOLA}annuaire/commerces/`, MORE_SHOPS = `${ISOLA}annuaire/boutiques-hiver/`, SKISET = 'https://www.skiset.com/station-ski/isola-2000';
const shop = (name: string, at: LonLat | null, url: string, zh: string, en: string): Entry => ({ name, kind: 'rental', at, url, text: { zh, en } });
const thing = (kind: ServiceKind, zh: string, en: string, at: LonLat | null, url: string, text: Words): Entry => ({ name: { zh, en }, kind, at, url, text });

const SERVICES: Record<string, Services> = {
  'isola-2000': {
    // From the first car park on the way in to the far end of the village.
    rental: [
      shop('ISOGLISSE', [7.149268, 44.190408], `${SHOPS}iso-glisse/`, 'P1 停车场，缆车脚下。周一到周五 8:45–13:00、15:00–17:15，周末 8:30–17:00', 'Car park P1, at the foot of the lifts. Monday to Friday 8:45–13:00 and 15:00–17:15, weekends 8:30–17:00'),
      shop('Intersport Skifun, Chastellar', [7.158322, 44.185953], `${SHOPS}ski-fun-intersport-3-boutiques-a-service/`, 'P2 停车场，Le Chastellar 楼。每天 8:00–19:00，到 4 月 25 日。也租雪橇和雪鞋', 'Car park P2, building Le Chastellar. Daily 8:00–19:00, until 25 April. Also sledges and snowshoes'),
      shop('Magic Snow, Ski Republic', [7.158397, 44.185512], `${SHOPS}magic-snow-ski-republic/`, 'P2 停车场，La Lombarde 楼。每天 8:00–18:00，到 4 月 25 日', 'Car park P2, building La Lombarde. Daily 8:00–18:00, until 25 April'),
      shop('1mprévu Snow Shop', [7.159223, 44.185243], `${SHOPS}1mprevu-shop-location/`, '购物长廊，Le Malinvern 楼。租双板、单板和滑雪服。官网没写营业时间', 'Shopping gallery, building Le Malinvern. Skis, snowboards and clothing. Its page gives no hours'),
      shop('Ski Pro', [7.15996, 44.184967], 'https://www.location-ski-isola2000.fr', '中心广场，雪票售票处对面。每天 8:30–19:00', 'Central square, across from the lift pass desk. Daily 8:30–19:00'),
      shop('Intersport Skifun, Pelevos', [7.159663, 44.184884], `${MORE_SHOPS}intersport-skifun-pelevos/`, 'Le Pelevos 楼。每天 8:30–19:30，到 4 月 25 日', 'Building Le Pelevos. Daily 8:30–19:30, until 25 April'),
      shop('Skiset Morisset 2', [7.159744, 44.184945], SKISET, '购物长廊，Le Saint Pierre 楼。每天 8:30–19:00。也租登山滑雪板和雪鞋', 'Shopping gallery, building Le Saint Pierre. Daily 8:30–19:00. Also touring skis and snowshoes'),
      shop('Quartz Sport, Sport 2000', [7.159683, 44.184794], 'https://quartzsport.sport2000.fr', 'Le Saint Pierre 楼，雪道边。每天 8:30–19:00，到 4 月 18 日。也租登山滑雪板、雪鞋和雪崩信标', 'Building Le Saint Pierre, on the snow front. Daily 8:30–19:00, until 18 April. Also touring skis, snowshoes and avalanche transceivers'),
      shop('Ski Gliss, Skimium', null, `${SHOPS}skimium-ski-shop/`, '购物长廊，雪票售票处旁。每天 8:30–19:00，周五周六到 19:30，到 4 月 18 日', 'Shopping gallery, next to the lift pass desk. Daily 8:30–19:00, Fridays and Saturdays until 19:30, until 18 April'),
      shop('Skiset Morisset 1', [7.160328, 44.184748], SKISET, '购物长廊，Le Tavels 楼。每天 8:30–19:00。也租雪鞋', 'Shopping gallery, building Le Tavels. Daily 8:30–19:00. Also snowshoes'),
      shop('Ekosport Rent, Ski Service', [7.16051, 44.184674], 'https://www.ekosport-rent.com/fr/magasins/1340-ekosport-rent-ski-service', '购物长廊，Le Tavels 楼。每天 8:30–19:30', 'Shopping gallery, building Le Tavels. Daily 8:30–19:30'),
      shop('Snow Shop, Sport 2000', [7.160602, 44.184421], 'https://snowshop.sport2000.fr', '购物长廊，Le Tavels 楼。每天 8:30–19:30。也租登山滑雪板', 'Shopping gallery, building Le Tavels. Daily 8:30–19:30. Also touring skis'),
      // Two pages put the building La Lombarde in two places, so this one has no sign.
      shop('Ski Shop, Skimium', null, `${MORE_SHOPS}skimium-ski-shop-3/`, '购物长廊，La Lombarde 楼。官网没写营业时间', 'Shopping gallery, building La Lombarde. Its page gives no hours'),
      shop('Intersport Skifun, Mercière', [7.160893, 44.184256], `${MORE_SHOPS}intersport-skifun-merciere/`, 'La Mercière 楼。每天 8:30–19:00，到 4 月 25 日。也租雪橇和雪鞋', 'Building La Mercière. Daily 8:30–19:00, until 25 April. Also sledges and snowshoes'),
      shop('Skiset Morisset 3', [7.159901, 44.187411], SKISET, '上面的 Le Hameau。周一到周五 8:30–13:00、15:00–18:30，周末和学校假期 8:30–19:00', 'Le Hameau, above the village. Monday to Friday 8:30–13:00 and 15:00–18:30, weekends and school holidays 8:30–19:00'),
    ],
    activities: [
      thing('sledging', '儿童雪橇道', 'Sledge run for children', null, `${ISOLA}annuaire/station/equipement/espace-luge/`, { zh: '雪场正面，Pas du Loup 酒店旁，免费。雪橇可在租赁店租', en: 'On the snow front beside the hotel Pas du Loup, free. Shops rent sledges' }),
      thing('sledging', '傍晚雪橇 Instant Luge', 'Evening sledging, Instant Luge', [7.159277, 44.184161], `${ISOLA}grande-descente-en-luge/`, { zh: '假期里部分日子 17:00–18:00，坐魔毯上去滑下来，免费。要戴头盔，自带雪橇。日期看当周活动表', en: 'On some days of the holidays, 17:00–18:00: up by magic carpet and down again, free. Bring a helmet and a sledge. See the programme of the week for the days' }),
      thing('dog-sled', '狗拉雪橇', 'Dog sledding', null, `${ISOLA}chiens-de-traineaux/`, { zh: 'Traineau des Loups Blancs，约 45 分钟，也有夜间场。只收支票或现金，要预订，集合地点预订时问', en: 'Traineau des Loups Blancs, about 45 min, also at night. Cheque or cash only. Book ahead and ask where to meet' }),
      thing('snowmobile', '雪地摩托', 'Snowmobile tour', [7.162558, 44.182069], `${ISOLA}motoneige/`, { zh: 'Chalet Belvédère 餐厅出发，每天 16:30 起，约 45 分钟，教练带队，到 4 月 18 日。要预订', en: 'From the restaurant Chalet Belvédère, daily from 16:30, about 45 min with an instructor, until 18 April. Book ahead' }),
      thing('ice-driving', '冰上驾驶', 'Ice driving', [7.148942, 44.190476], `${ISOLA}conduite-sur-glace/`, { zh: 'P1 停车场的冰面赛道，可坐副驾体验或上课，要预订。官网没写今年的开放日期，订前先问', en: 'Ice circuit at car park P1, as a passenger or with lessons. Book ahead. This winter’s dates are not on its page, so ask first' }),
      thing('snowshoe', '雪鞋徒步', 'Snowshoe walks', [7.16215, 44.18236], `${ISOLA}randonnee-raquette/`, { zh: '小教堂后面出发：Grizzly 约 1.5 小时，较易；Grand Tour 约 4 小时，中等。雪鞋可在租赁店租，也可请向导', en: 'From behind the chapel: Grizzly, about 1.5 h, easy; Grand Tour, about 4 h, moderate. Shops rent snowshoes, and there are guides' }),
      thing('snowshoe', '雪鞋徒步加奶酪火锅', 'Snowshoe walk with fondue', null, `${ISOLA}sortie-raquettes-fondue/`, { zh: '学校假期里 17:00，向导带队，10 岁起。在旅游局预订', en: 'In school holidays at 17:00 with a guide, from age 10. Book at the tourist office' }),
      thing('yooner', '坐式滑雪 Yooner', 'Yooner, a low sit-on ski', [7.159683, 44.184794], `${ISOLA}yooner/`, { zh: 'Quartz Sport 店集合，30–40 分钟，10 岁起。要有头盔和新手区缆车票，要预订', en: 'Meet at Quartz Sport, 30–40 min, from age 10. Needs a helmet and a beginners’ lift pass. Book ahead' }),
      thing('night-skiing', '夜滑和滑雪表演', 'Night skiing and ski show', null, `${ISOLA}ski-show-isola-2000/`, { zh: 'Chapelle 雪道，12 月 30 日、2 月 11、18、25 日：19:00 表演，之后夜滑', en: 'On the piste Chapelle, 30 December, 11, 18 and 25 February: show at 19:00, then night skiing' }),
      thing('snow-volley', '雪地排球', 'Snow volleyball', null, `${ISOLA}snow-volley/`, { zh: '雪场正面，Guinguette 对面，免费。时间看当周活动表', en: 'On the snow front, across from the Guinguette, free. See the programme of the week for the times' }),
      thing('playground', '儿童乐园 Isoù Land', 'Playground Isoù Land', null, `${ISOLA}village-des-enfants/`, { zh: '软垫攀爬设施，2 岁起，每天开，免费。家长要在旁边', en: 'Soft climbing frames, from age 2, daily, free. Parents stay with their children' }),
      thing('games', '游戏室 Salle Mercière', 'Games room, Salle Mercière', [7.160552, 44.184309], `${ISOLA}annuaire/espaces-loisirs-sportifs-et-culturels-durant-ete/salle-merciere/`, { zh: '购物长廊里，台球、乒乓球、桌上足球和游戏机，免费。开放时间问旅游局', en: 'In the shopping gallery: pool, table tennis, table football and consoles, free. Ask the tourist office for the hours' }),
      thing('cinema', '电影院 Ciné 2000', 'Cinema Ciné 2000', [7.159497, 44.185026], `${ISOLA}programme-du-cinema/`, { zh: 'Le Malinvern 楼。17:30 和 21:00 两场，周三到周日，学校假期每天', en: 'Building Le Malinvern. 17:30 and 21:00, Wednesday to Sunday, daily in school holidays' }),
      thing('spa', '水疗 Spa Eskimo', 'Spa Eskimo', [7.164372, 44.184129], `${ISOLA}annuaire/se-relaxer-en-hiver/spa-eskimo/`, { zh: 'Chalet Marano 酒店，蒸汽浴、桑拿和按摩。每天 10:00–19:00，到 4 月 4 日，16 岁起', en: 'Hotel Chalet Marano: steam bath, sauna and massage. Daily 10:00–19:00, until 4 April, from age 16' }),
    ],
    note: { zh: '露天泳池只在夏天开。官方页面上没有找到溜冰场。', en: 'The outdoor pool is open in summer only. The official pages name no ice rink.' },
  },
};

/** Where to rent, and what to do beside skiing. Null for a resort where nobody has looked yet. */
export function services(resort: string, lang: Lang, now = new Date()) {
  const s = SERVICES[resort];
  if (!s) return null;
  const list = (all: Entry[]) => all.map(({ name, text, ...rest }) => ({ name: typeof name === 'string' ? name : name[lang], ...rest, text: text[lang] }));
  return { checked: SERVICES_CHECKED, expired: expired(SERVICES_CHECKED, 'services', now), rental: list(s.rental), activities: list(s.activities), note: s.note?.[lang] ?? null };
}
