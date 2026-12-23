import type { Camera, Resort } from './types.ts';

const cams = (page: string, list: [name: string, shows: Camera['shows'], path: string][]): Camera[] => list.map(([name, shows, path]) => ({ name, shows, url: page + path }));

export const RESORTS: Resort[] = [
  { id: 'isola-2000', name: 'Isola 2000', lat: 44.1869, lon: 7.1454, baseM: 2000, summitM: 2603,
    cameras: cams('https://www.stationsnicecotedazur.com/fr/webcam/isola/', [['Chastillon', 'lift', '#station'], ['Front de Neige', 'slopes', '#front-neige'], ['Tête Cabane', 'slopes', '#tete-cabane'], ['Sistron', 'slopes', '#sistron'], ['Centre Station', 'village', '#centre']]),
    website: 'https://isola2000.com', liftradar: 'isola-2000', openpiste: 'isola-2000', areas: ['Isola 2000'], zone: 'B', dayTrips: true, view: { from: 20, above: 28 },
    entrances: [{ name: 'Front de Neige', kind: 'village', lifts: ['Pelevos', 'Belvédère', 'Roubines', 'Front de Neige 1'] }, { name: 'Mercantour', kind: 'carpark', lifts: ['Mercantour', 'Lombarde', 'Combe Grosse', 'Chastillon'] }],
    aliases: {
      'acces genisserie': ['Access Geniserie'], bartavelle: ['Bartavelle Haut', 'Bartavelle Bas'], boulevard: ['Boulevarde'],
      'baisse cabane': ['Cabane'], 'colonel cuggia': ['Cuggia'], grizzli: ['Grizli'], 'a geants': ['Géant'],
    } },
  { id: 'valberg', name: 'Valberg', lat: 44.0955, lon: 6.9307, baseM: 1700, summitM: 2000,
    cameras: cams('https://app.webcam-hd.com/valberg/', [['Les Launes', 'slopes', 'nordique_des_launes'], ['Leysin', 'village', 'leysin'], ['Place du village', 'village', 'valberg_village'], ['Ancolies', 'village', 'ancolie']]),
    website: 'https://www.valberg.com', liftradar: 'valberg', openpiste: 'valberg', areas: ['Domaine skiable Valberg'], zone: 'B', dayTrips: true, view: { from: 60, above: 28 },
    entrances: [{ name: 'Valberg', kind: 'village', lifts: ['Clot de Maty', 'Vasson', 'Garibeuil 1'] }, { name: 'Les Éguilles', kind: 'carpark', lifts: ['Éguilles', 'Saint-Jean'] }],
    aliases: { 'geants noire': ['Géants'], 'geants rouge': ['Géants'], kl: ['Stade KL'] },
    liftAliases: { 'clos maty': ['Clot de Maty'], 'liaison saint jean eguilles': ['Éguilles - Saint Jean'], olympic: ['Olympique'], 'cimes rages': ['Ragès'] } },
  { id: 'auron', name: 'Auron', lat: 44.2126, lon: 6.8984, baseM: 1600, summitM: 2445,
    cameras: cams('https://www.stationsnicecotedazur.com/fr/webcam/auron/', [['Chastellares', 'slopes', '#chastellares'], ['Dôme', 'slopes', '#dome'], ['Berchia', 'slopes', '#berchia'], ['Blainon', 'slopes', '#blainon'], ['Village', 'village', '#village']]),
    website: 'https://hiver.auron.com',
    // Its own bulletin is an embedded document, which the sources cannot read.
    bulletins: [{ name: 'Auron', url: 'https://hiver.auron.com/bulletin-des-pistes/' }, { name: 'Skiinfo', url: 'https://www.skiinfo.fr/alpes-du-sud/auron/bulletin-neige' }],
    liftradar: 'auron', openpiste: 'auron', areas: ['Auron'], zone: 'B', dayTrips: true, view: { from: 20, above: 28 },
    entrances: [{ name: 'Auron', kind: 'village', lifts: ['Las Donnas', 'Nabines', 'Blainon', 'Prés'] }, { name: 'Saint-Étienne-de-Tinée', kind: 'town', lifts: ['Pinatelle'] }] },
  { id: 'serre-chevalier', name: 'Serre Chevalier', lat: 44.9349, lon: 6.4915, baseM: 1400, summitM: 2800,
    cameras: cams('https://www.skaping.com/', [['Chantemerle, Ratier', 'lift', 'serre-chevalier/saint-chaffrey'], ['Villeneuve, Méa', 'lift', 'serre-chevalier/mea'], ['Le Monêtier, Bachas', 'lift', 'serrechevalier/monetier'], ['Prorel', 'slopes', 'serre-chevalier/prorel'], ['Cucumelle', 'slopes', 'serre-chevalier/cucumelle'], ['Briançon', 'village', 'serre-chevalier/briancon']]),
    website: 'https://www.serre-chevalier.com', liftradar: 'serre-chevalier', openpiste: 'serre-chevalier', areas: ['Serre-Chevalier'], zone: 'B', dayTrips: false, view: { from: 60, above: 28 },
    parts: { bearing: 140, cuts: [550, 4300, 7950], entrances: [2, 1, 0, 3] },
    entrances: [{ name: 'Chantemerle', kind: 'village', lifts: ['TCD10 Ratier', 'TSD6 Blétonet'] }, { name: 'Villeneuve', kind: 'village', lifts: ['TCD4 Aravet', 'Casse du Bœuf', 'TCD10 Pontillas'] }, { name: 'Le Monêtier', kind: 'village', lifts: ['Bachas', 'Aya'] }, { name: 'Briançon', kind: 'town', lifts: ['Prorel 1'] }],
    aliases: {
      'clot gaillard': ['Clos Gaillard'], condamine: ['Condamines'], 'noire cibouit': ['Cibouït'], 'rouge cibouit': ['Cibouït'],
      'rouge yret': ['Yret'], 'trois croix': ['3 Croix'],
    },
    liftAliases: { 'pra long': ['Pralong'] } },
];
