import type { Camera, Resort } from './types.ts';

/** at: longitude, latitude, and 1 when it is only rough. Serre Chevalier: from the pages of the cameras; Berchia: OpenStreetMap; the rest: the station, peak or place in OpenStreetMap that the name or the picture points to. Left out where that would be a guess. */
const cams = (page: string, list: [name: string, shows: Camera['shows'], path: string, at?: [number, number, 1?] | null, turns?: Camera['turns']][]): Camera[] => list.map(([name, shows, path, at, turns = null]) => ({ name, shows, url: page + path, at: at ? [at[0], at[1]] : null, roughly: !!at?.[2], turns }));

export const RESORTS: Resort[] = [
  { id: 'isola-2000', name: 'Isola 2000', lat: 44.1869, lon: 7.1454, baseM: 2000, summitM: 2603,
    cameras: cams('https://www.stationsnicecotedazur.com/fr/webcam/isola/', [['Chastillon', 'lift', '#station', [7.1509, 44.1893, 1]], ['Front de Neige', 'slopes', '#front-neige', [7.15649, 44.18532, 1]], ['Tête Cabane', 'slopes', '#tete-cabane', [7.14522, 44.18209, 1]], ['Sistron', 'slopes', '#sistron', [7.1243, 44.17332, 1]], ['Centre Station', 'village', '#centre', [7.15789, 44.1867, 1]]]),
    website: 'https://isola2000.com', liftradar: 'isola-2000', openpiste: 'isola-2000', areas: ['Isola 2000'], zone: 'B', dayTrips: true, view: { from: 20, above: 28 },
    entrances: [{ name: 'Front de Neige', kind: 'village', lifts: ['Pelevos', 'Belvédère', 'Roubines', 'Front de Neige 1'] }, { name: 'Mercantour', kind: 'carpark', lifts: ['Mercantour', 'Lombarde', 'Combe Grosse', 'Chastillon'] }],
    aliases: {
      'acces genisserie': ['Access Geniserie'], bartavelle: ['Bartavelle Haut', 'Bartavelle Bas'], boulevard: ['Boulevarde'],
      'baisse cabane': ['Cabane'], 'colonel cuggia': ['Cuggia'], grizzli: ['Grizli'], 'a geants': ['Géant'],
    } },
  { id: 'valberg', name: 'Valberg', lat: 44.0955, lon: 6.9307, baseM: 1700, summitM: 2000,
    cameras: cams('https://app.webcam-hd.com/valberg/', [['Les Launes', 'slopes', 'nordique_des_launes', [6.96656, 44.0908, 1], 'wide'], ['Leysin', 'village', 'leysin', null, 'wide'], ['Place du village', 'village', 'valberg_village', [6.93005, 44.09582, 1], 'wide'], ['Ancolies', 'village', 'ancolie', null, 'wide']]),
    website: 'https://www.valberg.com', liftradar: 'valberg', openpiste: 'valberg', areas: ['Domaine skiable Valberg'], zone: 'B', dayTrips: true, view: { from: 60, above: 28 },
    entrances: [{ name: 'Valberg', kind: 'village', lifts: ['Clot de Maty', 'Vasson', 'Garibeuil 1'] }, { name: 'Les Éguilles', kind: 'carpark', lifts: ['Éguilles', 'Saint-Jean'] }],
    aliases: { 'geants noire': ['Géants'], 'geants rouge': ['Géants'], kl: ['Stade KL'] },
    liftAliases: { 'clos maty': ['Clot de Maty'], 'liaison saint jean eguilles': ['Éguilles - Saint Jean'], olympic: ['Olympique'], 'cimes rages': ['Ragès'] } },
  { id: 'auron', name: 'Auron', lat: 44.2126, lon: 6.8984, baseM: 1600, summitM: 2445,
    cameras: cams('https://www.stationsnicecotedazur.com/fr/webcam/auron/', [['Chastellares', 'slopes', '#chastellares', [6.92601, 44.2202, 1]], ['Dôme', 'slopes', '#dome'], ['Berchia', 'slopes', '#berchia', [6.90289, 44.2362]], ['Blainon', 'slopes', '#blainon', [6.92808, 44.20773, 1]], ['Village', 'village', '#village', [6.93104, 44.22504, 1]]]),
    website: 'https://hiver.auron.com',
    // Its own bulletin is an embedded document, which the sources cannot read.
    bulletins: [{ name: 'Auron', url: 'https://hiver.auron.com/bulletin-des-pistes/' }, { name: 'Skiinfo', url: 'https://www.skiinfo.fr/alpes-du-sud/auron/bulletin-neige' }],
    liftradar: 'auron', openpiste: 'auron', areas: ['Auron'], zone: 'B', dayTrips: true, view: { from: 20, above: 28 },
    entrances: [{ name: 'Auron', kind: 'village', lifts: ['Las Donnas', 'Nabines', 'Blainon', 'Prés'] }, { name: 'Saint-Étienne-de-Tinée', kind: 'town', lifts: ['Pinatelle'] }] },
  { id: 'serre-chevalier', name: 'Serre Chevalier', lat: 44.9349, lon: 6.4915, baseM: 1400, summitM: 2800,
    cameras: cams('https://www.skaping.com/', [['Chantemerle, Ratier', 'lift', 'serre-chevalier/saint-chaffrey', [6.5874, 44.93342]], ['Villeneuve, Méa', 'lift', 'serre-chevalier/mea', [6.52897, 44.9215]], ['Le Monêtier, Bachas', 'lift', 'serrechevalier/monetier', [6.50061, 44.94933]], ['Prorel', 'slopes', 'serre-chevalier/prorel', [6.57465, 44.90394]], ['Cucumelle', 'slopes', 'serre-chevalier/cucumelle', [6.5102, 44.93163], 'round'], ['Briançon', 'village', 'serre-chevalier/briancon', [6.64426, 44.89998], 'round']]),
    website: 'https://www.serre-chevalier.com', liftradar: 'serre-chevalier', openpiste: 'serre-chevalier', areas: ['Serre-Chevalier'], zone: 'B', dayTrips: false, view: { from: 60, above: 28 },
    parts: { bearing: 140, cuts: [550, 4300, 7950], entrances: [2, 1, 0, 3] },
    entrances: [{ name: 'Chantemerle', kind: 'village', lifts: ['TCD10 Ratier', 'TSD6 Blétonet'] }, { name: 'Villeneuve', kind: 'village', lifts: ['TCD4 Aravet', 'Casse du Bœuf', 'TCD10 Pontillas'] }, { name: 'Le Monêtier', kind: 'village', lifts: ['Bachas', 'Aya'] }, { name: 'Briançon', kind: 'town', lifts: ['Prorel 1'] }],
    aliases: {
      'clot gaillard': ['Clos Gaillard'], condamine: ['Condamines'], 'noire cibouit': ['Cibouït'], 'rouge cibouit': ['Cibouït'],
      'rouge yret': ['Yret'], 'trois croix': ['3 Croix'],
    },
    liftAliases: { 'pra long': ['Pralong'] } },
  // The ski areas of the Chamonix valley. No piste leads from one to another; one report covers them all. Left out: Planards and La Poya, a few drag lifts each in Chamonix and at Le Buet, and the Aiguille du Midi and Montenvers, which have no pistes.
  { id: 'brevent-flegere', name: 'Brévent-Flégère', lat: 45.9340, lon: 6.8380, baseM: 1030, summitM: 2525, cameras: cams('https://en.chamonix.com/', [['Brévent', 'slopes', 'brevent-2525m', [6.83792, 45.93334, 1]], ['Planpraz', 'slopes', 'webcams/panocam-planpraz-altitude-2000-m', [6.85259, 45.93585, 1], 'wide'], ['Flégère, Index', 'slopes', 'webcams/flegere-index-2396-m', [6.87285, 45.96848, 1], 'wide'], ['Flégère', 'slopes', 'flegere-1900-m', [6.88704, 45.96034, 1]]]),
    website: 'https://www.chamonix.com', liftradar: 'chamonix', openpiste: 'chamonix', shared: { name: 'Chamonix', sectors: ['BREVENT', 'FLEGERE'] }, areas: ['Brévent/Flégère (Chamonix)'], zone: 'A', dayTrips: false, view: { from: 140, above: 28 },
    entrances: [{ name: 'Chamonix, Le Brévent', kind: 'town', lifts: ['Planpraz'] }, { name: 'Les Praz', kind: 'village', lifts: ['Flégère'] }],
    aliases: { 'retour plan praz verte': ['Retour Planpraz Verte', 'Retour Planpraz'], 'remuaz bas stade': ['Remuaz Bas'] } },
  { id: 'grands-montets', name: 'Grands Montets', lat: 45.9610, lon: 6.9560, baseM: 1235, summitM: 2765, cameras: cams('https://en.chamonix.com/', [['Bochard', 'slopes', 'webcams/bochard-grands-montets-1972-m', [6.94294, 45.96791, 1]], ['Lognan, Retour Pendant', 'slopes', 'webcams/grands-montets-lognan-return-pendant', [6.93559, 45.96062, 1]]]),
    website: 'https://www.chamonix.com', liftradar: 'chamonix', openpiste: 'chamonix', shared: { name: 'Chamonix', sectors: ['GRANDS MONTETS', 'LES CHOSALETS'] }, areas: ['Les Grands Montets', 'Les Chosalets (Chamonix)'], zone: 'A', dayTrips: false, view: { from: 320, above: 28 },
    entrances: [{ name: 'Argentière', kind: 'village', lifts: ['Plan Joran', 'Télécabine de Lognan'] }],
    liftAliases: { marmottons: ['Marmotton'], 'grand chosalet': ['Chosalets'], 'petit chosalet': ['Baby Chosalets'] } },
  { id: 'balme', name: 'Balme', lat: 46.0290, lon: 6.9700, baseM: 1260, summitM: 2270, cameras: cams('https://en.chamonix.com/', [['Tête de Balme', 'slopes', 'webcams/panocam-tete-de-balme-2320m', [6.96251, 46.03075, 1], 'wide'], ['Charamillon', 'slopes', 'node/63', [6.95627, 46.01482, 1], 'wide'], ['Autannes', 'lift', 'webcams/balme-autannes-chair-lift', [6.9563, 46.01411, 1]]]),
    website: 'https://www.chamonix.com', liftradar: 'chamonix', openpiste: 'chamonix', shared: { name: 'Chamonix', sectors: ['DOMAINE DE BALME', 'LA VORMAINE'] }, areas: ['Balme - Vallorcine', 'Vormaine'], zone: 'A', dayTrips: false, view: { from: 265, above: 34 },
    entrances: [{ name: 'Le Tour', kind: 'village', lifts: ['Charamillon'] }, { name: 'Vallorcine', kind: 'village', lifts: ['Vallorcine'] }],
    aliases: { stade: ['Stade Balme'] }, liftAliases: { col: ['Col de Balme'], 'mini vormaine': ['Minivor'] } },
  { id: 'les-houches', name: 'Les Houches', lat: 45.8800, lon: 6.7600, baseM: 1000, summitM: 1900, cameras: cams('https://en.chamonix.com/', [['Prarion', 'slopes', 'node/54', [6.75311, 45.88623, 1]], ['Les Houches', 'village', 'webcams/les-houches-village-1000m']]),
    website: 'https://www.chamonix.com', liftradar: 'chamonix', openpiste: 'chamonix', shared: { name: 'Chamonix', sectors: ['LES HOUCHES'] }, areas: ['Les Houches - Saint-Gervais'], zone: 'A', dayTrips: false, view: { from: 10, above: 35 },
    entrances: [{ name: 'Les Houches', kind: 'village', lifts: ['Bellevue', 'Prarion'] }],
    aliases: { 'kandahar inferieur shuss battendier': ['Kandahar Inférieur Schuss Battendier'], 'shuss dames': ['Schuss des Dames'], fontaine: ['Fontaines'], 'grand bois': ['Grands Bois'], maisonneuve: ['Maison Neuve'] },
    liftAliases: { maisonneuve: ['Maison Neuve'], 'tlc col voza': ['Col de Voza'] } },
];
