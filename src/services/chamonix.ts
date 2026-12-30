import { rents, shop, thing } from './entry.ts';
import type { Entry, Services } from './entry.ts';

const CH = 'https://www.chamonix.com/', SKI = `${CH}a-voir-a-faire/sports-et-outdoor/le-ski-dans-la-vallee-de-chamonix-mont-blanc/location-de-ski-et-snowboard/`;

/** Shops in the town of Chamonix, from the lifts to the north. The lifts of Brévent and of Aiguille du Midi both start in town. */
const TOWN: Entry[] = [
  rents('Bozon Sports', [6.86341, 45.924004], `${SKI}bozon-sports`, { zh: 'Brévent 缆车下面，18 route Henriette d’Angeville', en: 'Below the Brévent lift, 18 route Henriette d’Angeville' }, '9:00–18:00', '04-18'),
  rents('Skiset Aiguille du Midi', [6.869923, 45.918855], `${CH}location-remorque-enfant/skiset-aiguille-du-midi-chamonix-velo`, { zh: 'Aiguille du Midi 缆车脚下，451 avenue du Lyret', en: 'At the foot of the Aiguille du Midi cable car, 451 avenue du Lyret' }, null, '04-30'),
  shop('Legend’Chx', [6.868987, 45.919124], `${CH}location-velo-de-route/legend-chx`, 'Aiguille du Midi 缆车附近，218 avenue de l’Aiguille du Midi。周一到周五 9:30–12:30、15:00–19:00，周末下午 14:30 起。Black Crows 滑雪板，也租分体单板', 'Near the Aiguille du Midi cable car, 218 avenue de l’Aiguille du Midi. Monday to Friday 9:30–12:30 and 15:00–19:00, weekends from 14:30 in the afternoon. Black Crows skis, also splitboards'),
  rents('ChamonixSki', [6.863966, 45.918617], `${CH}revendeurs-ski-dynastar/chamonixski-com`, '117 route des Pècles', '8:00–19:30', '05-05', ['touring']),
  shop('Salomon Store', [6.866841, 45.920946], `${CH}congres-location-de-materiel/salomon-store-chamonix`, '306 rue du Docteur Paccard。每天开，官网没写几点', '306 rue du Docteur Paccard. Daily, its page gives no hours'),
  shop('Snell Sports', [6.8683, 45.922349], `${CH}revendeurs-ski-dynastar/snell-sports`, '104 rue du Docteur Paccard。每天开，官网没写几点。也租登山滑雪板和雪鞋', '104 rue du Docteur Paccard. Daily, its page gives no hours. Also touring skis and snowshoes'),
  shop('Intersport 4810 by Pitte', [6.86986, 45.923656], `${SKI}intersport-4810-by-pitte`, '12 avenue Michel Croz。每天开，官网没写几点。也租雪鞋和雪橇', '12 avenue Michel Croz. Daily, its page gives no hours. Also snowshoes and sledges'),
  shop('Ravanel & Co', [6.870803, 45.925202], `${CH}congres-location-de-materiel/ravanel-co-chamonix`, '53 avenue du Mont-Blanc。每天开，官网没写几点。也租登山滑雪板和越野滑雪板', '53 avenue du Mont-Blanc. Daily, its page gives no hours. Also touring skis and cross-country skis'),
  rents('Skiset Ginabelle Centre', [6.873118, 45.924047], `${SKI}skiset-ginabelle-centre`, '43 place du Poilu', '8:30–12:30, 15:30–19:00', '04-28'),
  rents('Sport 2000 La Ginabelle', [6.873193, 45.923931], `${SKI}sport-2000-la-ginabelle`, '120 place du Poilu', null, null),
  shop('Sanglard Sports', [6.873322, 45.924677], `${CH}location-remorque-enfant/sanglard-sports`, '199 place du Mont-Blanc。每天开，官网没写几点', '199 place du Mont-Blanc. Daily, its page gives no hours'),
  shop('Slash', [6.870176, 45.926812], `${CH}location-velo-de-route/slash-chamonix`, '404 rue Joseph Vallot。每天开，官网没写几点。单板专门店，也租分体单板', '404 rue Joseph Vallot. Daily, its page gives no hours. A snowboard shop, also splitboards'),
  rents('Desailloud Sports', [6.870211, 45.928033], `${CH}revendeurs-ski-dynastar/desailloud-sports`, '521 rue Joseph Vallot', false, '05-09', ['nordic', 'shoes', 'clothes']),
  rents('Intersport Le Bouchet', [6.875231, 45.926659], `${CH}location-remorque-enfant/intersport`, { zh: '240 route du Bouchet，门口有停车位', en: '240 route du Bouchet, with parking at the door' }, '8:30–19:00', '04-30', ['nordic']),
];
const WALKS: Entry[] = [
  thing('snowshoe', '雪鞋路线', 'Snowshoe routes', null, `${CH}activites/randonnees/itineraires-de-randonnees-en-raquettes`, { zh: '整个山谷 20 条，官网有地图，也可以跟向导走', en: '20 in the whole valley, with a map on the page. Guides lead walks too' }),
  thing('paragliding', '双人滑翔伞', 'Tandem paragliding', null, `${CH}activites/le-parapente-dans-la-vallee-de-chamonix`, { zh: '山谷里有几家，要预订，看天气', en: 'Several schools in the valley. Book ahead, weather permitting' }),
];
const TOWN_DO: Entry[] = [
  thing('sledging', '轨道雪橇 Alpine Coaster', 'Rail sledge Alpine Coaster', [6.877398, 45.924498], `${CH}activites-automne/luge-sur-rails-alpine-coaster-de-chamonix`, { zh: 'Les Planards，1,300 米，不用预订，下雨也开。每天 11:00–18:00，到 5 月 2 日', en: 'Les Planards, 1,300 m, no booking, open in the rain too. Daily 11:00–18:00, until 2 May' }),
  thing('playground', '游乐园', 'Amusement park', [6.877398, 45.924498], `${CH}activites-automne/parc-d-attractions-de-chamonix`, { zh: '和轨道雪橇在一起，1 岁起就有能玩的。每天 11:00–17:30，到 5 月 2 日', en: 'Beside the rail sledge, with rides from age 1. Daily 11:00–17:30, until 2 May' }),
  thing('sledging', '雪橇道 Bois du Bouchet', 'Sledge run Bois du Bouchet', [6.876085, 45.930384], `${CH}pistes-de-luge/piste-de-luge-du-bois-du-bouchet`, { zh: '免费，离镇中心几步路。雪够就每天开，到 3 月 31 日', en: 'Free, a short walk from the centre. Daily until 31 March if there is enough snow' }),
  thing('ice-rink', '露天溜冰场', 'Outdoor ice rink', [6.871873, 45.92508], `${CH}a-voir-a-faire/en-interieur/patinoire-et-matchs-de-hockey/patinoire-exterieure-du-mont-blanc`, { zh: 'Place du Mont-Blanc。每天 14:00–20:00，19:00 停止入场，到 3 月 7 日。天气太差会关', en: 'Place du Mont-Blanc. Daily 14:00–20:00, last entry 19:00, until 7 March. Closed in very bad weather' }),
  thing('ice-rink', '看冰球比赛', 'Ice hockey matches', null, `${CH}activites/en-interieur/patinoire-et-matchs-de-hockey-1`, { zh: '1 月 3、10、15、21、26、29 日，2 月 2、16、21 日，在镇上的室内冰场', en: 'On 3, 10, 15, 21, 26 and 29 January and 2, 16 and 21 February, at the indoor rink in town' }),
  thing('pool', '泳池 Richard Bozon', 'Pool Richard Bozon', [6.873574, 45.928603], `${CH}activites-automne/piscine-richard-bozon`, { zh: '周一到周五 12:00–19:30，周末 14:00–19:30，到 5 月 2 日。12 月 31 日 18:00 关，1 月 1 日 15:00 开', en: 'Monday to Friday 12:00–19:30, weekends 14:00–19:30, until 2 May. Closes at 18:00 on 31 December, opens at 15:00 on 1 January' }),
  thing('spa', '水疗 QC Spa', 'QC Spa', [6.874382, 45.929337], `${CH}activites-automne/qc-spa-chamonix`, { zh: '每天，14 岁起，有露天热水池。时间看官网', en: 'Daily, from age 14, with a hot pool outdoors. See its page for the hours' }),
  thing('museum', '勃朗峰博物馆', 'Musée du Mont-Blanc', [6.87109, 45.923603], `${CH}en-cas-de-mauvais-temps/le-musee-du-mont-blanc`, { zh: '2026 年 7 月重新开放。10:00–18:00，周二和 1 月 1 日关', en: 'Reopened in July 2026. 10:00–18:00, closed on Tuesdays and 1 January' }),
  thing('cinema', '电影院 Vox', 'Cinema Vox', null, `${CH}activites-automne/cinema-vox`, { zh: '22 cour du Bartavel，3 个厅，全年每天，有原声场', en: '22 cour du Bartavel, three screens, daily all year, some films in the original language' }),
  ...WALKS,
];

/** The valley of Chamonix, by the village each ski area starts from. */
export const CHAMONIX: Record<string, Services> = {
  'brevent-flegere': { rental: TOWN, activities: TOWN_DO, note: null, rentalNote: { zh: 'Les Praz 的 Ravanel & Co 在 Flégère 缆车脚下，官网写着暂时关闭。', en: 'Ravanel & Co at Les Praz, by the Flégère lift, is closed for now according to its page.' } },
  'aiguille-du-midi': { rental: TOWN, activities: TOWN_DO, note: null },
  'grands-montets': {
    rental: [
      shop('Skimax Les Grands Montets', [6.921752, 45.975985], `${SKI}location-de-skis-les-houches/skimax-les-grands-montets`, 'Grands Montets 脚下，34 chemin des Arberons。每天 8:30–12:30、15:00–18:00，学校假期的周五到周日中午不休息，到 5 月 2 日', 'At the foot of Grands Montets, 34 chemin des Arberons. Daily 8:30–12:30 and 15:00–18:00, without a break on Fridays to Sundays in the school holidays, until 2 May'),
      shop('Stamos Sports', [6.925399, 45.981136], `${CH}location-vae/stamos-sports`, 'Argentière，1 chemin Sous la Grand。每天 8:30–12:30、15:30–19:00，学校假期的周五到周日不休息、开到 19:30，到 5 月 4 日。也租登山滑雪板、雪鞋和雪崩安全装备', 'Argentière, 1 chemin Sous la Grand. Daily 8:30–12:30 and 15:30–19:00, on Fridays to Sundays in the school holidays without a break until 19:30, until 4 May. Also touring skis, snowshoes and avalanche gear'),
      shop('Namasté Sport', [6.925701, 45.98194], `${CH}location-vae/namaste-sport`, 'Argentière 火车站 50 米，141 rue Charlet Straton。官网没写营业时间。也租 telemark 滑雪板，店里有咖啡吧', '50 m from Argentière station, 141 rue Charlet Straton. Its page gives no hours. Also telemark skis, with a café inside'),
    ],
    activities: [
      ...WALKS,
    ],
    note: { zh: '溜冰、泳池、电影院在霞慕尼镇上，见 Brévent-Flégère。', en: 'For ice skating, swimming and films go to Chamonix, listed under Brévent-Flégère.' },
  },
  balme: {
    rental: [],
    activities: [
      thing('sledging', '雪橇道，Vallorcine', 'Sledge run at Vallorcine', [6.932416, 46.030804], `${CH}pistes-de-luge/piste-de-luge-de-vallorcine`, { zh: '免费，旅游局后面，村里的店租雪橇。雪够就开，到 3 月 14 日，日期待官方确认', en: 'Free, behind the tourist office; the shops in the village rent sledges. Until 14 March if there is enough snow, dates to be confirmed' }),
      ...WALKS,
    ],
    rentalNote: { zh: 'Le Tour 和 Vallorcine 的租赁店，旅游局官网没有列出，最近的在 Argentière，见 Grands Montets。', en: 'The tourist office lists no rental shop at Le Tour or Vallorcine; the nearest are at Argentière, listed under Grands Montets.' },
    note: { zh: 'Barberine 老屋博物馆只在 7、8 月开。', en: 'The Barberine house museum opens only in July and August.' },
  },
  'les-houches': {
    rental: [
      rents('Balmat Sports', null, `${SKI}location-de-skis-les-houches/balmat-sports`, { zh: 'Prarion 缆车对面，92 place du Prarion', en: 'Opposite the Prarion gondola, 92 place du Prarion' }, false, '04-19', ['touring']),
      rents('Battendier Sports', null, `${CH}revendeurs-ski-dynastar/battendier-sports`, { zh: 'Prarion 雪道脚下，108 place du Prarion', en: 'At the foot of the Prarion pistes, 108 place du Prarion' }, false, '04-15'),
      rents('Intersport Les Houches', null, `${CH}location-vae/intersport-les-houches`, { zh: 'Bellevue 缆车脚下，31 place de la Fruitière', en: 'At the foot of the Bellevue cable car, 31 place de la Fruitière' }, '8:30–18:30', '04-11', ['touring', 'shoes', 'sledges', 'scoot', 'beacon']),
      shop('Cyprien Sports Skimium', null, `${CH}location-velo-enfant/cyprien-sports-skimium`, 'Bellevue 缆车附近，244 rue de l’Essert。每天 8:30–19:00，学校假期以外的周一到周五 12:00–14:00 休息，到 4 月 11 日。也租登山滑雪板和雪鞋', 'Near the Bellevue cable car, 244 rue de l’Essert. Daily 8:30–19:00, closed 12:00–14:00 on weekdays outside the school holidays, until 11 April. Also touring skis and snowshoes'),
    ],
    activities: [
      thing('ice-rink', '露天溜冰场', 'Outdoor ice rink', [6.800097, 45.89189], `${CH}a-voir-a-faire/en-interieur/patinoire-et-matchs-de-hockey/patinoire-des-houches`, { zh: '村中心 Le Tourchet。到 3 月 7 日：学校假期每天 14:00–19:00，周二、周五到 21:00；1 月 4 日到 2 月 5 日 15:00–19:00，周五到 21:00，周一关', en: 'Le Tourchet, in the village. Until 7 March: daily 14:00–19:00 in the school holidays, Tuesdays and Fridays until 21:00; from 4 January to 5 February 15:00–19:00, Fridays until 21:00, closed on Mondays' }),
      thing('sledging', '雪橇场 Le Tourchet', 'Sledging area Le Tourchet', [6.80002, 45.892269], `${CH}installations-sportives/espace-luge-du-tourchet`, { zh: '免费，2 岁起。雪够就每天开，到 3 月 7 日', en: 'Free, from age 2. Daily until 7 March if there is enough snow' }),
      thing('sledging', '雪橇道 Prarion', 'Sledge run Prarion', null, `${CH}pistes-de-luge/piste-de-luge-prarion`, { zh: 'Prarion 缆车顶上，1,850 米，要买步行者往返票。雪够就每天开，到 4 月 12 日', en: 'At the top of the Prarion gondola, 1,850 m; a return ticket for walkers is needed. Daily until 12 April if there is enough snow' }),
      thing('climbing', '室内攀岩 Mont-Blanc Escalade', 'Indoor climbing, Mont-Blanc Escalade', null, `${CH}activites-automne/mont-blanc-escalade`, { zh: '330 route du Nant Jorland，5 岁起，可租装备。每天，1 月 1 日关', en: '330 route du Nant Jorland, from age 5, gear for hire. Daily, closed on 1 January' }),
      ...WALKS,
    ],
    note: { zh: '游泳池和电影院在霞慕尼镇上，见 Brévent-Flégère。', en: 'For swimming and films go to Chamonix, listed under Brévent-Flégère.' },
  },
};
