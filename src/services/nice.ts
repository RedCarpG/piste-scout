import { rents, shop, thing } from './entry.ts';
import type { Services, Words } from './entry.ts';

const ISOLA = 'https://isola2000.com/', SHOPS = `${ISOLA}annuaire/commerces/`, MORE_SHOPS = `${ISOLA}annuaire/boutiques-hiver/`, SKISET = 'https://www.skiset.com/station-ski/isola-2000';
const COTE = 'https://www.explorenicecotedazur.com/', AURON = `${COTE}commerce/`, VALBERG = 'https://www.valberg.com/', IN_VALBERG = `${VALBERG}commerce-service/`, FOUX = 'https://www.valdallos.com/';
const CENTRE: Words = { zh: '中心广场', en: 'Central square' }, PLATEAU: Words = { zh: 'Chastellarès 高地', en: 'Plateau de Chastellarès' };
/** Near Nice. */
export const NICE: Record<string, Services> = {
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
  auron: {
    // From the village square outwards, the plateau last.
    rental: [
      rents('Georges Sport, Go Sport', [6.931792, 44.22527], 'https://www.georgessportsauron.com/', CENTRE, '8:30–18:00', '04-13', ['touring', 'shoes', 'sledges']),
      rents('Intersport Place Centrale', [6.931824, 44.22497], `${AURON}intersport-place-centrale/`, CENTRE, '8:30–19:00', '04-13', ['sledges']),
      rents('Sport 2000 Adventmount', [6.932103, 44.225116], 'https://www.location-ski-auron.com', CENTRE, '8:30–18:00', '04-15'),
      rents('Tout Schuss', [6.932135, 44.224628], `${AURON}magasin-de-sport-tout-schuss/`, CENTRE, '8:00–19:00', '04-13', ['touring', 'shoes', 'sledges', 'clothes']),
      rents('Sport 2000 Flowsport', [6.931631, 44.225239], 'https://www.location-ski-auron.com', 'Boulevard Georges Pompidou', '8:30–18:30', '03-31'),
      rents('Stop Ski', [6.932872, 44.224717], `${AURON}stop-ski/`, 'Boulevard de Saint-Étienne', '8:30–18:00', '04-13', ['touring', 'sledges']),
      rents('Ski Shop Les Gentianes', [6.931253, 44.225386], `${AURON}ski-shop-les-gentianes/`, 'Rue Sainte Marie-Madeleine', '8:30–18:30', '03-30', ['shoes', 'sledges']),
      rents('Ski Shop, Skimium', [6.930376, 44.225615], 'https://www.skimium.fr/station/auron/magasin/ski-shop-la-lugiere', { zh: 'Avenue de Malhira，La Lugière 楼', en: 'Avenue de Malhira, building La Lugière' }, '8:30–19:00', '03-31', ['shoes', 'sledges', 'scoot']),
      rents('Alti Gliss Skiset', [6.9294, 44.226808], `${AURON}alti-gliss-skiset/`, 'Rond-point du Riou', '8:30–18:00', '04-13', ['shoes', 'sledges']),
      rents('Intersport Monde des Neiges', [6.925307, 44.228286], `${AURON}intersport-monde-des-neiges/`, 'Route de Nabinas', '8:30–18:30', '03-30', ['sledges']),
      rents('L’Atelier du skieur', [6.925403, 44.220924], 'https://latelierduskieur.fr/', PLATEAU, '8:30–17:30', '04-13', ['sledges']),
    ],
    activities: [
      thing('ice-rink', '溜冰场', 'Ice rink', [6.931681, 44.22501], `${COTE}structure/patinoire-dauron/`, { zh: '每天开，到 3 月 7 日。平日 16:00–19:30，周末和学校假期的时间看官网。可租冰鞋', en: 'Daily until 7 March. On working days 16:00–19:30; see its page for weekends and school holidays. Skates for hire' }),
      thing('ice-rink', '冰上滚球', 'Pétanque on ice', [6.931835, 44.225124], `${COTE}activite/petanque-sur-glace/`, { zh: '溜冰场，周六，10 岁起', en: 'At the ice rink on Saturdays, from age 10' }),
      thing('sledging', '雪橇道', 'Sledge run', [6.921648, 44.221685], `${COTE}structure/piste-de-luge/`, { zh: 'Chastellarès 高地，65 米长，免费。每天 9:00–17:00，到 4 月 13 日', en: 'On the plateau de Chastellarès, 65 m long, free. Daily 9:00–17:00, until 13 April' }),
      thing('tubing', '雪圈', 'Tubing', [6.922124, 44.22149], `${COTE}activite/luge-tubing/`, { zh: 'Chastellarès 高地，免费。12 岁起，有大人陪 6 岁起。时间看当周活动表', en: 'On the plateau de Chastellarès, free. From age 12, or 6 with an adult. See the programme of the week for the times' }),
      thing('sledging', '连排雪橇 Snake Gliss', 'Snake Gliss, a train of sledges', [6.93213, 44.225043], `${COTE}structure/snake-gliss/`, { zh: '周末和学校假期，周六 17:00–18:00，到 3 月 31 日。要有步行缆车票', en: 'Weekends and school holidays, Saturdays 17:00–18:00, until 31 March. Needs a pedestrian lift pass' }),
      thing('snowmobile', '雪地摩托', 'Snowmobile tour', [6.922956, 44.221346], `${COTE}prestataire/auron-motoneiges-events/`, { zh: 'Auron Motoneiges Events，Chastellarès 高地。每天 17:00–20:00，到 3 月 30 日', en: 'Auron Motoneiges Events, on the plateau de Chastellarès. Daily 17:00–20:00, until 30 March' }),
      // Its page puts it two kilometres outside the ski area, so it has no sign.
      thing('dog-sled', '狗拉雪橇', 'Dog sledding', null, `${COTE}prestataire/the-wild-spark/`, { zh: 'The Wild Spark，在滑雪区里。集合地点预订时问', en: 'The Wild Spark, on the ski area. Ask where to meet when you book' }),
      thing('snowshoe', '雪鞋徒步', 'Snowshoe walks', [6.929077, 44.226292], `${COTE}itineraire/raquettes-a-neige/`, { zh: '两条有标记的环线，共 9 公里，从 Boulevard du Riou 出发', en: 'Two marked loops, 9 km in all, from the Boulevard du Riou' }),
      thing('snowshoe', '向导带队的雪鞋徒步', 'Snowshoe walk with a guide', null, `${COTE}activite/rando-raquette-decouverte/`, { zh: '到 4 月 11 日，要预订', en: 'Until 11 April. Book ahead' }),
      thing('visit', '参观造雪机房', 'Visit to the snow factory', [6.92413, 44.221543], `${COTE}activite/visite-de-lusine-a-neige/`, { zh: '周四 10:45，免费，到 3 月 20 日', en: 'Thursdays at 10:45, free, until 20 March' }),
      thing('pool', '泳池 Complexe Aquatique', 'Pool, Complexe Aquatique', [6.931502, 44.226223], `${COTE}structure/complexe-aquatique-piscine-dauron/`, { zh: '有儿童池和按摩池。官网列出的开放期是 1 月 19 日到 4 月 11 日，每天的时间看官网', en: 'With a children’s pool and massage jets. Its page lists 19 January to 11 April; see there for the hours of each day' }),
      thing('spa', '水疗 Le Chalet d’Auron', 'Spa Le Chalet d’Auron', [6.935533, 44.227148], `${COTE}structure/spa-le-chalet-dauron/`, { zh: '酒店里。每天 13:30–19:00，到 4 月 13 日', en: 'In the hotel. Daily 13:30–19:00, until 13 April' }),
      thing('games', '游戏室 Salle Rovery', 'Games room, Salle Rovery', [6.928526, 44.226372], `${COTE}structure/salle-multi-loisirs/`, { zh: '免费，6 岁起。开放时间看官网', en: 'Free, from age 6. See its page for the hours' }),
    ],
    note: { zh: 'Auron 有电影院，但官方页面上没有找到它的资料。', en: 'Auron has a cinema, but the official pages found do not describe it.' },
  },
  valberg: {
    rental: [
      rents('Guibert Sport', [6.930472, 44.095109], `${IN_VALBERG}guibert-sport/`, '6 avenue de Valberg', null, null, ['touring', 'shoes', 'sledges']),
      rents('Botton Skiset', [6.931197, 44.094954], `${IN_VALBERG}botton-skiset/`, '8 avenue de Valberg', null, null, ['touring', 'split', 'shoes', 'sledges', 'clothes']),
      rents('Skimium by Botton', [6.931197, 44.094954], `${IN_VALBERG}skimium-by-botton/`, '8 avenue de Valberg', null, null, ['shoes', 'clothes']),
      rents('Blanche Neige, Sport 2000', [6.93205, 44.094474], `${IN_VALBERG}blanche-neige-sport-2000/`, { zh: '10 avenue de Valberg，教堂对面，每周开七天', en: '10 avenue de Valberg, across from the church, open seven days a week' }, null, null, ['touring', 'nordic', 'shoes', 'sledges']),
      rents('Sandia Sports, Ekosport Rent', [6.931787, 44.094482], `${IN_VALBERG}sandia-sports-ekosport-rent/`, { zh: '12 avenue de Valberg，每周开七天', en: '12 avenue de Valberg, open seven days a week' }, null, null, ['touring', 'shoes', 'sledges']),
      // The place on its page is not at its address, so it has no sign.
      rents('Précision Ski, Alti Sport', null, `${IN_VALBERG}precision-ski-alti-sport/`, '14 avenue de Valberg', '8:30–19:00', null),
      rents('Aiglon Sports, Go Sport', [6.939152, 44.089552], `${IN_VALBERG}aiglon-sports/`, { zh: '65 avenue de Valberg，从 Beuil 进村的路口', en: '65 avenue de Valberg, where the road from Beuil comes in' }, null, null, ['nordic', 'shoes', 'sledges']),
    ],
    activities: [
      thing('sledging', '雪橇道', 'Sledge runs', [6.93032, 44.095576], `${VALBERG}les-activites/sports-dhiver/activites-neige/luge/`, { zh: '免费。村中心有幼儿道，高尔夫球场的越野滑雪中心有幼儿道和 6 岁起的大道，Beuil 和 Les Launes 也有。有免费班车', en: 'Free. A run for small children in the village; at the golf course one for them and a big one from age 6; also at Beuil and Les Launes. Free shuttle' }),
      thing('snowshoe', '雪鞋徒步', 'Snowshoe walks', null, `${VALBERG}les-activites/sports-dhiver/activites-neige/raquettes/`, { zh: '40 多公里有标记的路线，从高尔夫球场、Garibeuil 和 Beuil-Les Launes 三处出发', en: 'More than 40 km of marked walks, from the golf course, from Garibeuil and from Beuil-Les Launes' }),
      thing('snowmobile', '雪地摩托', 'Snowmobile tour', [6.936936, 44.090647], `${VALBERG}activite/motoneige-valberg/`, { zh: '日出或日落时，向导带队，要预订', en: 'At sunrise or sunset with a guide. Book ahead' }),
      thing('visit', '不滑雪也能坐的缆车 Croix du Sapet', 'Chairlift for walkers, Croix du Sapet', [6.936151, 44.091253], `${VALBERG}equipement/telesiege-de-la-croix-du-sapet/`, { zh: '雪季里每天开，上面看风景', en: 'Daily in the season, for the view' }),
      thing('pool', '室内温水泳池', 'Heated indoor pool', [6.935442, 44.09173], `${VALBERG}les-activites/piscine/`, { zh: 'Parc des Sports。平时周三到周日 14:00–20:00，学校假期除周二外每天，12 月 24 和 31 日 13:00–19:00。要穿贴身泳裤', en: 'Parc des Sports. Wednesday to Sunday 14:00–20:00, in school holidays every day but Tuesday, 24 and 31 December 13:00–19:00. Fitted swimwear only' }),
      thing('cinema', '电影院 Le Dahut', 'Cinema Le Dahut', [6.928598, 44.096641], `${VALBERG}les-activites/cinema-le-dahut/`, { zh: '在 DOME 楼里，场次看官网', en: 'In the building DOME. See its page for the programme' }),
      thing('planetarium', '天文馆', 'Planetarium', [6.928598, 44.096641], `${VALBERG}les-activites/planetarium/`, { zh: '在 DOME 楼里，网上订票', en: 'In the building DOME. Tickets online' }),
      thing('museum', '国家公园之家', 'House of the national park', null, `${VALBERG}les-activites/maison-du-parc/`, { zh: '周二到周日 9:00–12:00、14:00–17:30', en: 'Tuesday to Sunday 9:00–12:00 and 14:00–17:30' }),
      thing('spa', '水疗 Le Chalet Suisse', 'Spa Le Chalet Suisse', [6.930052, 44.095062], `${IN_VALBERG}espace-bien-etre-le-chalet-suisse/`, { zh: '酒店里，桑拿、蒸汽浴和按摩浴缸，要预订', en: 'In the hotel: sauna, steam bath and hot tub. Book ahead' }),
    ],
    note: { zh: '夏季雪橇、蹦床和攀岩冬天不开。官方页面上没有找到溜冰场。', en: 'The summer sledge, the trampolines and the climbing are closed in winter. The official pages name no ice rink.' },
  },
  'val-d-allos': {
    // La Foux, the village at the foot of these pistes, from the bottom of the village upwards.
    rental: [
      rents('Top Ski Skimium', [6.570082, 44.288591], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sports-top-ski-skimium-val-dallos-la-foux.html`, { zh: 'Lou Recatadou 楼', en: 'Building Lou Recatadou' }, '8:30–19:00', '04-04', ['touring', 'shoes', 'sledges', 'yooner', 'beacon']),
      rents('Mountain Paradise Labrau, Sport 2000', [6.570785, 44.287059], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sports-gravier-sports-labrau-sport-2000-val-dallos-la-foux.html`, { zh: 'Labrau 区', en: 'Quarter Labrau' }, null, null, ['shoes', 'sledges', 'scoot']),
      // Its page gives a quarter and a place that do not match, so it has no sign.
      rents('Mountain Paradise, Sport 2000', null, `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sports-mountain-paradise-sport-2000.html`, { zh: 'Labrau 区', en: 'Quarter Labrau' }, null, null),
      rents('Espace Fun', [6.569119, 44.28963], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sports-espace-fun-la-foux.html`, '180 chemin de la patinoire', '8:30–19:00', '04-04'),
      rents('Foux de ski Le Centre, Ekosport', [6.568703, 44.289816], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sport-gravier-sports-sport-2000-val-dallos-la-foux.html`, { zh: '中心', en: 'Centre of the resort' }, null, null, ['touring', 'shoes', 'sledges', 'scoot']),
      rents('Lantelme Sports Skiset', [6.56903, 44.290045], `${FOUX}louer-des-skis-louer-des-velos-magasins-de-sport-mode-pret-a-porter-magasin-de-sports-lantelme-sports-skiset-val-dallos-la-foux.html`, { zh: '中心，购物长廊', en: 'Centre of the resort, shopping gallery' }, '8:30–19:30', '04-04', ['touring', 'shoes', 'sledges']),
      rents('Chez Marcel Skiset', [6.568897, 44.290339], `${FOUX}louer-des-skis-louer-des-velos-magasins-de-sport-magasin-de-sports-chez-marcel-skiset-val-dallos-la-foux.html`, { zh: '中心，Le Dahut 楼', en: 'Centre of the resort, building Le Dahut' }, '8:30–19:00', '04-04', ['touring', 'shoes', 'sledges', 'yooner']),
      rents('Intersport', [6.569379, 44.290492], `${FOUX}louer-des-skis-louer-des-velos-magasins-de-sport-mode-pret-a-porter-magasin-de-sports-intersport-val-dallos-la-foux.html`, 'Pont du Verdon', '8:30–19:00', '04-04', ['shoes', 'scoot']),
      rents('Intersport Val Benoît', [6.569079, 44.290561], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sport-intersport-val-benoit-val-dallos-la-foux.html`, { zh: '中心，Le Val Benoît 楼', en: 'Centre of the resort, building Le Val Benoît' }, '8:30–19:00', '04-04', ['shoes', 'scoot']),
      rents('Précision Ski, Val d’Allos Sports', [6.569283, 44.291237], `${FOUX}louer-des-skis-louer-des-velos-magasins-de-sport-magasin-de-sports-val-d-allos-sports.html`, { zh: '中心，Les Marmottes 2 楼', en: 'Centre of the resort, building Les Marmottes 2' }, '8:30–18:30', '04-04', ['touring', 'scoot']),
      rents('Adrénaline', [6.566606, 44.292055], `${FOUX}louer-des-skis-magasins-de-sport-mode-pret-a-porter-magasin-de-sports-adrenaline-val-dallos-la-foux.html`, { zh: '419 route de l’Aiguille，La Croisette 楼，雪道边', en: '419 route de l’Aiguille, building La Croisette, beside the piste' }, null, '04-30'),
      rents('Plein Sud Skiset', [6.566643, 44.292036], `${FOUX}louer-des-skis-magasins-de-sport-magasin-de-sports-plein-sud-skiset-val-dallos-la-foux.html`, { zh: 'Les Chauvets 区', en: 'Quarter Les Chauvets' }, null, '04-04', ['shoes', 'sledges']),
      rents('Netski Snow Shop 1850', [6.568751, 44.297022], `${FOUX}louer-des-skis-louer-des-velos-magasins-de-sport-mode-pret-a-porter-magasin-de-sports-netski-snow-shop-1850-des-etoiles-val-dallos-la-foux.html`, { zh: '1850 route de Barcelonnette，Les Étoiles 长廊', en: '1850 route de Barcelonnette, gallery Les Étoiles' }, '8:30–18:00', '04-04', ['touring', 'split', 'scoot', 'snooc', 'clothes']),
      rents('Les Balcons du Soleil Skiset', [6.56836, 44.298548], `${FOUX}louer-des-skis-magasins-de-sport-magasins-de-sports-les-balcons-du-soleil-skiset-val-dallos-la-foux.html`, { zh: 'Les Étoiles 区，Allos 山口公路旁', en: 'Quarter Les Étoiles, on the road to the Col d’Allos' }, '9:00–12:00, 15:00–18:30', '03-28', ['shoes', 'sledges']),
    ],
    activities: [
      thing('sledging', '轨道雪橇 Verdon Express', 'Rail sledge, Verdon Express', [6.56984, 44.295675], `${FOUX}luge-multisaison-verdon-express-la-foux-dallos.html`, { zh: 'Marin Pascal 缆车旁，下行 665 米，3 岁起。每天 11:00–18:00，B 区学校假期到 19:00，到 4 月 4 日', en: 'Beside the chairlift Marin Pascal, 665 m down, from age 3. Daily 11:00–18:00, until 19:00 in the school holidays of zone B, until 4 April' }),
      thing('sledging', '连排雪橇 Snake Gliss', 'Snake Gliss, a train of sledges', [6.568671, 44.290368], `${FOUX}snake-gliss-la-foux-dallos.html`, { zh: '3 公里多的下坡，8 岁起。每天 16:15 在 Le Dahut 餐馆集合，到 4 月 4 日，要预订。要头盔和手套', en: 'More than 3 km down, from age 8. Daily, meet at 16:15 at the brasserie Le Dahut, until 4 April. Book ahead, bring a helmet and gloves' }),
      thing('sledging', '雪橇道', 'Sledge run', [6.567235, 44.29218], `${FOUX}stade-de-luge-val-d-allos-la-foux-la-foux-dallos.html`, { zh: '法国滑雪学校儿童村后面，免费，到 4 月 7 日，看雪量。雪橇可在租赁店租', en: 'Behind the children’s village of the ski school ESF, free, until 7 April if there is snow. Shops rent sledges' }),
      thing('tubing', '雪圈', 'Tubing', [6.568111, 44.291989], `${FOUX}tubing-la-foux-dallos.html`, { zh: 'Les Chauvets，4 岁起，到 4 月 4 日。平时周六 14:00–18:00、周日 11:00–14:00，学校假期每天，时间看官网', en: 'Les Chauvets, from age 4, until 4 April. Saturdays 14:00–18:00 and Sundays 11:00–14:00; daily in school holidays, see its page for the hours' }),
      thing('ice-rink', '露天溜冰场', 'Outdoor ice rink', [6.569904, 44.289624], `${FOUX}patinoire-la-foux-dallos.html`, { zh: '每天开，到 3 月 21 日。平日 11:00–13:00、14:00–19:00，周六 10:00–22:00，周日 10:00–17:00，学校假期 10:00–19:30', en: 'Daily until 21 March. Working days 11:00–13:00 and 14:00–19:00, Saturdays 10:00–22:00, Sundays 10:00–17:00, school holidays 10:00–19:30' }),
      thing('playground', '儿童乐园 Crazy Park', 'Crazy Park', [6.56962, 44.289843], `${FOUX}crazy-park-la-foux-dallos.html`, { zh: '3 到 10 岁的电动小四轮、蹦极蹦床，身高 1.3 米起的漂移卡丁车。学校假期每天，平时周三和周末，到 4 月 11 日', en: 'Electric quads for ages 3 to 10, bungee trampoline, drift karts from 1.30 m tall. Daily in school holidays, otherwise Wednesdays and weekends, until 11 April' }),
      thing('snooc', '坐式滑具 Snooc', 'Snooc, a sit-on ski', [6.568751, 44.297022], 'https://snowshop1850.fr', { zh: 'Snow Shop 1850 租借并带队滑下来', en: 'Snow Shop 1850 rents them and leads runs down' }),
      thing('paragliding', '双人滑翔伞和速降伞', 'Paragliding and speed riding', [6.566525, 44.291667], `${FOUX}flying-nomad-speedriding-et-parapente-la-foux-dallos.html`, { zh: 'Flying Nomad，1 月 16 日到 4 月 4 日，看天气。要会滑雪道外', en: 'Flying Nomad, 16 January to 4 April, weather permitting. You need to ski well enough to leave the pistes' }),
      thing('snowshoe', '雪鞋徒步', 'Snowshoe walks', null, `${FOUX}raquette-neige.html`, { zh: '有标记的路线，La Foux 的 Grand Près 和 Cabane de la Sestrière 各约 3 公里、1 到 2 小时。也有向导带队', en: 'Marked walks; from La Foux the Grand Près and the Cabane de la Sestrière, about 3 km and 1 to 2 h each. There are guides too' }),
      thing('cinema', '电影院 L’Aiguille', 'Cinema L’Aiguille', [6.566445, 44.291622], `${FOUX}cinema-de-l-aiguille-la-foux-dallos.html`, { zh: '周一、周二、周五和周末，到 4 月 4 日', en: 'Mondays, Tuesdays, Fridays and weekends, until 4 April' }),
      thing('spa', '水疗 L’Atelier Spa', 'L’Atelier Spa', [6.568959, 44.290665], `${FOUX}spa-harmony-la-foux-dallos.html`, { zh: 'Le Val Benoît 楼，按摩浴缸、蒸汽浴和按摩。每天 9:00–19:00，到 4 月 4 日，要预订', en: 'Building Le Val Benoît: hot tub, steam bath and massage. Daily 9:00–19:00, until 4 April. Book ahead' }),
      thing('night-skiing', '滑雪表演', 'Ski show', [6.568027, 44.290439], `${FOUX}ski-show-val-d-allos-la-foux.html`, { zh: '雪场正面，2 月 26 日和 3 月 5 日 19:00，免费', en: 'On the snow front, 26 February and 5 March at 19:00, free' }),
    ],
    rentalNote: { zh: '只列 La Foux 的。Allos 村和 Le Seignus 是另外的地方，那里也有店。', en: 'Only La Foux is listed. The village of Allos and Le Seignus lie apart and have shops of their own.' },
    note: { zh: '只列 La Foux 的。Allos 村和 Le Seignus 是另外的地方，那里也有店。', en: 'Only La Foux is listed. The village of Allos and Le Seignus lie apart and have shops of their own.' },
  },
};
