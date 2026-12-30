// Photos of stations, villages, stops and activities, from Wikimedia Commons. Picked by hand on 28 and 30 December 2026: each was looked at, and its place
// checked by its title, its description or where it was taken. Only links and credits are kept here; the picture itself comes from Commons when a place is chosen.
import type { PhotoKind } from './types.ts';

const LICENCES = {
  'by 2.0': 'CC BY 2.0', 'by 3.0': 'CC BY 3.0', 'by 4.0': 'CC BY 4.0', 'by-sa 2.0': 'CC BY-SA 2.0', 'by-sa 3.0': 'CC BY-SA 3.0', 'by-sa 4.0': 'CC BY-SA 4.0', cc0: 'CC0', pd: 'Public domain',
} as const;
type Licence = keyof typeof LICENCES;
/**
 * Where: `@` and the name of an entrance, `#` and the name of a stop, `!` and the English name of an activity in src/services/, or the longest lift of a place and which end of it.
 * What it shows: the place itself, the view from there, something right beside it, or the place from afar.
 */
type Row = [spot: string, shows: PhotoKind, year: number, author: string, licence: Licence, file: string];

export const PHOTOS: Record<string, Row[]> = {
  'isola-2000': [
    ['@Front de Neige', 'far', 2010, 'Patrick Rouzet', 'by-sa 3.0', 'Isola 2000.jpg'],
    ['Sistron/high', 'view', 2006, 'Santiago Puig Vilado', 'by-sa 3.0', 'Mt. St. Sauveur from Mt. Sistron - panoramio.jpg'],
  ],
  valberg: [
    ['@Valberg', 'far', 2009, 'Ameilland', 'by-sa 3.0', 'Valberg panorama.jpg'],
    ['Croix du Sapet/high', 'view', 2009, 'Santiago Puig Vilado', 'by-sa 3.0', 'View from Coix du Sapet - panoramio.jpg'],
  ],
  auron: [
    ['@Auron', 'far', 2009, 'IbLeo', 'by-sa 3.0', 'General view of Auron village.JPG'],
  ],
  'serre-chevalier': [
    ['@Chantemerle', 'far', 2024, 'Poinas.thi', 'by-sa 4.0', 'Serre Chevalier Ski Center (FRA) 2024.jpg'],
    ['@Villeneuve', 'far', 2005, 'Melendil', 'by-sa 3.0', 'Villeneuve la salle la salle les alpes 05.jpg'],
    ['@Le Monêtier', 'far', 2021, 'Paul.genix', 'by-sa 4.0', 'Le Monetier les Bains - Village vu du haut.jpg'],
    ['@Briançon', 'far', 2025, 'Rémih', 'by-sa 4.0', 'Télécabine du Prorel @ Briançon.jpg'],
    ['Prorel 2/low', 'far', 2025, 'Rémih', 'by-sa 4.0', 'Gare intermédiaire télécabine du Prorel @ Briançon.jpg'],
    ['#Briançon', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Bâtiment voyageurs Gare de Briançon (septembre 2024).JPG'],
    ['#Le Monêtier, Église', 'near', 2021, 'Paul.genix', 'by-sa 4.0', 'Le Monetier les Bains - Église.jpg'],
    ['!Hot baths, Les Grands Bains', 'here', 2026, 'Asamboi', 'by-sa 4.0', 'Les Grands Bains du Monêtier.jpg'],
    ['!Indoor ice rink at Briançon', 'here', 2008, 'Benj05', 'by-sa 3.0', 'PatinoireRenéFroger.JPG'],
  ],
  'brevent-flegere': [
    ['!QC Spa', 'here', 2024, 'LIUCSouad03', 'cc0', 'Outside pool QC Terme Chamonix.jpg'],
    ['!Cinema Vox', 'here', 2007, 'DimiTalen', 'cc0', "Film crew in trompe l'oeil mural, Cinéma Vox, Chamonix-Mont-Blanc, 2007.jpg"],
    ['@Chamonix, Le Brévent', 'here', 2013, 'Tangopaso', 'pd', 'Télécabine de Planpraz (gare de départ).jpg'],
    ['@Les Praz', 'here', 2013, 'T. Thielemans', 'by 3.0', 'Téléphérique de la Flégère - panoramio.jpg'],
    ['Flégère/high', 'here', 2010, 'Ximonic (Simo Räsänen)', 'by-sa 3.0', 'La Flégère station, 2010 07.JPG'],
    ['Planpraz/high', 'here', 2019, 'Tiia Monto', 'by-sa 3.0', 'Planpraz station.jpg'],
    ['Brévent/low', 'here', 2013, 'Tangopaso', 'pd', 'Téléphérique du Brévent (departure station).jpg'],
    ['Brévent/high', 'here', 2010, 'arnepetter', 'by-sa 3.0', 'Brevent Top station Chamonix 2010 - panoramio.jpg'],
    ['Parsa/high', 'here', 2019, 'Tiia Monto', 'by-sa 3.0', 'La Parsa.jpg'],
    ['Liaison Brévent - Flégère/high', 'near', 2010, 'arnepetter', 'by-sa 3.0', 'Liaison Cable car Brevent-Flegere - panoramio.jpg'],
    ['#Chamonix-Mont-Blanc', 'here', 2018, 'Jesper Bøtker Mortensen', 'by-sa 4.0', 'Gare de Chamonix 2.jpg'],
  ],
  'aiguille-du-midi': [
    ['!QC Spa', 'here', 2024, 'LIUCSouad03', 'cc0', 'Outside pool QC Terme Chamonix.jpg'],
    ['!Cinema Vox', 'here', 2007, 'DimiTalen', 'cc0', "Film crew in trompe l'oeil mural, Cinéma Vox, Chamonix-Mont-Blanc, 2007.jpg"],
    ['@Chamonix, Aiguille du Midi', 'here', 2026, 'Christian David', 'by-sa 4.0', 'Téléphérique de l\'Aiguille-du-Midi, Lower station, Chamonix, Haute-Savoie.jpg'],
    ['@Chamonix, Montenvers', 'here', 2022, 'Florian Pépellin', 'by-sa 4.0', 'Gare de départ du Montenvers à Chamonix en soirée (juin 2022).JPG'],
    ['Train du Montenvers/high', 'here', 2024, 'Mateus2019', 'by-sa 3.0', 'FRA — Région Auvergne-Rhône-Alpes — Département Haute-Savoie — commune de Chamonix-Mont-Blanc — Montenvers (Besucher) — 2024-07-22 Mattes.jpg'],
    ['TPH Aiguille du Midi/low', 'here', 2026, 'Christian David', 'by-sa 4.0', 'Téléphérique de l\'Aiguille-du-Midi, Middle station, Chamonix, Haute-Savoie.jpg'],
    ['TPH Aiguille du Midi/high', 'here', 2018, 'Indresi', 'by-sa 4.0', 'Lower terraces of Aiguille du Midi seen from the summit. 2018.jpg'],
    ['TC Mer de Glace/low', 'here', 2026, 'Christian David', 'by-sa 4.0', 'Mer de Glace gondola station, Chamonix, Haute-Savoie.jpg'],
    ['TC Mer de Glace/high', 'view', 2026, 'Christian David', 'by-sa 4.0', 'Mer de Glace from Montenvers, Chamonix, Haute-Savoie.jpg'],
    ['#Aiguille du Midi', 'near', 2022, 'Florian Pépellin', 'by-sa 4.0', 'Train Z 850 à Chamonix-Aiguille du Midi en soirée (juin 2022).JPG'],
    ['#Chamonix-Mont-Blanc', 'here', 2018, 'Jesper Bøtker Mortensen', 'by-sa 4.0', 'Gare de Chamonix 2.jpg'],
  ],
  'grands-montets': [
    ['@Argentière', 'here', 2019, 'Tiia Monto', 'by-sa 3.0', 'Les Grands Montets station.jpg'],
    ['Plan Joran/high', 'near', 2019, 'Tiia Monto', 'by-sa 3.0', 'Les Grands Montets 2019.jpg'],
    ['#Argentière', 'here', 2019, 'Tiia Monto', 'by-sa 3.0', 'Argentière - train station.jpg'],
  ],
  balme: [
    ['@Vallorcine', 'near', 2022, 'Rémih', 'by-sa 4.0', 'Télécabine de Vallorcine.jpg'],
    ['Charamillon/high', 'here', 2013, 'T. Thielemans', 'by 3.0', 'Télésiège de Charamillon - panoramio.jpg'],
    ['TSD Tête de Balme/high', 'view', 2026, 'Bedrock201', 'by-sa 3.0', 'Mont Blanc od północy.jpg'],
    ['#Vallorcine', 'here', 2013, 'T. Thielemans', 'by 3.0', 'Gare-train station Vallorcine - panoramio.jpg'],
  ],
  'les-houches': [
    ['@Les Houches', 'near', 2008, 'Nicolas Vigier', 'by-sa 2.0', 'Les Houches 2757389119 9fcac95e35 o.jpg'],
    ['Bellevue/high', 'here', 2026, 'Rémih', 'by-sa 4.0', 'Téléphérique de Bellevue @ Bellevue 03.jpg'],
  ],
  vars: [
    ['Fontbonne V11/low', 'here', 2012, 'Hungarian skier', 'by 3.0', 'Vars, Winter 2012 - panoramio (26).jpg'],
    ['Bois Noir V12/high', 'here', 2012, 'Hungarian skier', 'by 3.0', 'Vars, Winter 2012 - panoramio (45).jpg'],
  ],
  risoul: [
    ['@Risoul 1850', 'near', 2012, 'Hungarian skier', 'by 3.0', 'Risoul, Winter 2012 - panoramio (3).jpg'],
    ['Homme de Pierre/high', 'near', 2012, 'Hungarian skier', 'by 3.0', 'Risoul - panoramio (4).jpg'],
    ['Clos du Vallon R2/high', 'near', 2012, 'Hungarian skier', 'by 3.0', 'Risoul, Winter 2012 - panoramio (18).jpg'],
  ],
  'val-d-allos': [
    ['@La Foux', 'here', 2013, 'Sébastien Thébault', 'by-sa 3.0', 'Allos, La Foux d’Allos22.JPG'],
  ],
  'puy-saint-vincent': [
    ['@PSV 1600', 'here', 2011, 'Prométhée33', 'by-sa 3.0', 'Station 1600-A.JPG'],
  ],
  'val-thorens': [
    ['@Val Thorens', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Val Thorens village et Funitel en hiver (février 2024).JPG'],
    ['@Orelle', 'here', 2012, 'Remontees', 'by-sa 3.0', 'Orelle-Telecabine 3 Vallées Express.jpg'],
    ['Télécabine d\'Orelle/high', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Gare d\'arrivée Télécabine 3-Vallées-Express en hiver (février 2024).JPG'],
    ['Cime Caron/high', 'view', 2015, 'qwesy qwesy', 'by 3.0', 'Les 3 Vallées, View from Cime de Caron to Val Thorens - panoramio.jpg'],
    ['Boismint/high', 'view', 2022, 'DimiTalen', 'cc0', 'View of Val Thorens in the morning from Boismint 1.jpg'],
    ['Funitel Péclet/high', 'view', 2015, 'qwesy qwesy', 'by 3.0', 'Les 3 Vallées, View from Peclet to Val Thorens - panoramio.jpg'],
  ],
  tignes: [
    ['@Le Lac', 'here', 2018, 'Florian Pépellin', 'by-sa 4.0', 'Départ de la télécabine de la Tovière à Tignes (été 2018) 1.JPG'],
    ['@Val Claret', 'here', 2023, 'Tiia Monto', 'by-sa 4.0', 'Tignes Funicular station.jpg'],
    ['@Tignes 1800', 'here', 2026, 'Florian Pépellin', 'by-sa 4.0', 'Centre Tignes 1800 en hiver (février 2026).JPG'],
    ['Funiculaire Perce-Neige/high', 'here', 2017, 'Antoine Lamielle', 'by-sa 4.0', '2017-01 Funiculaire Du Perce-Neige Tignes 01.jpg'],
    ['Palafour/high', 'view', 2017, 'Antoine Lamielle', 'by-sa 4.0', '2017-01 Tignes 15.jpg'],
    ['Panoramic/low', 'near', 2023, 'Tiia Monto', 'by-sa 4.0', 'Grande Motte - station.jpg'],
    ['#Tignes Le Lac', 'here', 2023, 'Tiia Monto', 'by 4.0', 'Bus station in Tignes.jpg'],
    ['#Tignes Val Claret', 'here', 2023, 'Tiia Monto', 'by-sa 4.0', 'Val Claret Grande Motte.jpg'],
    ['#Tignes 1800', 'here', 2023, 'Tiia Monto', 'by-sa 4.0', 'Les Boisses - bus stop.jpg'],
  ],
  'val-d-isere': [
    ['@Val d\'Isère', 'view', 2023, 'Tiia Monto', 'by-sa 4.0', 'Val-d\'Isère - Rocher de Bellevarde.jpg'],
    ['@La Daille', 'far', 2015, 'Tiia Monto', 'by-sa 3.0', 'Val-d\'Isère - La Daille.jpg'],
    ['@Le Fornet', 'here', 2023, 'Tiia Monto', 'by-sa 4.0', 'Le Fornet 3.jpg'],
    ['Solaise/high', 'here', 2023, 'Kulmalukko', 'by-sa 4.0', 'Solaise, Val-d\'Isère.jpg'],
    ['Daille/high', 'near', 2011, 'Kai Hendry', 'by 2.0', 'La Folie Douce Val d\'Isère - IMG 20110308 161344 (5523131817).jpg'],
    ['#Val d’Isère, Gare routière', 'here', 2023, 'Tiia Monto', 'by-sa 4.0', 'Gare Routière.jpg'],
  ],
  'les-arcs': [
    ['@Arc 1800', 'here', 2015, 'DimiTalen', 'cc0', 'Tournavelles, Arc 1800.jpg'],
    ['@Arc 1600', 'here', 2022, 'Florian Pépellin', 'by-sa 4.0', 'Front de neige Arc 1600 (mars 2022).JPG'],
    ['@Arc 2000', 'here', 2023, 'Florian Pépellin', 'by-sa 4.0', 'Place Olympique Front de neige Arc 2000 (hiver 2023).JPG'],
    ['@Plan-Peisey', 'here', 2022, 'Florian Pépellin', 'by-sa 4.0', 'Village de Plan-Peisey à Vallandry en été (août 2022).JPG'],
    ['@Vallandry', 'here', 2010, 'DimiTalen', 'cc0', 'Vallandry at the bottom of the slopes, 2010.jpg'],
    ['Peisey/high', 'here', 2020, 'DimiTalen', 'cc0', 'Télésiège de Peisey, top station.jpg'],
    ['Vagère/high', 'here', 2015, 'DimiTalen', 'cc0', 'TSD Vagère top station with the Dents du Peigne, Les Arcs, 2015.jpg'],
    ['Transarc II/low', 'here', 2023, 'Florian Pépellin', 'by-sa 4.0', 'Départ Télécabine Transarc II vers Aiguille Grive (hiver 2023).JPG'],
    ['Cabriolet/high', 'here', 2023, 'Florian Pépellin', 'by-sa 4.0', 'Télécabine Cabriolet à Arc 2000 en hiver (mars 2023).JPG'],
    ['#Arc 1600, Funiculaire', 'here', 2023, 'Florian Pépellin', 'by-sa 4.0', 'Funiculaire à Arc 1600 au matin (août 2023).JPG'],
  ],
  'la-plagne': [
    ['@Plagne Centre', 'here', 2017, 'DimiTalen', 'cc0', 'Plagne Centre, April 2017.jpg'],
    ['@Belle Plagne', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Belle-Plagne et Télécabine Roche de Mio en hiver (février 2024).JPG'],
    ['@Montalbert', 'far', 2019, 'Audrey OT', 'by-sa 4.0', 'La-Plagne-Montalbert OTGP.jpg'],
    ['@Montchavin', 'near', 2025, 'HartOve', 'by-sa 4.0', 'Vanoise express La Plagne station.jpg'],
    ['@Champagny', 'here', 2026, 'Florian Pépellin', 'by-sa 4.0', 'Télécabine de Champagny en début d\'été (juin 2026).JPG'],
    ['Roche de Mio 2/high', 'near', 2025, 'Rémih', 'by-sa 4.0', 'Nouvelle télécabine de la Roche-de-Mio 01.jpg'],
    ['Glaciers 1/high', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Départ Télécabine Glaciers Roche de Mio à La Plagne (février 2024).JPG'],
    ['Glaciers 2/low', 'here', 2024, 'Florian Pépellin', 'by-sa 4.0', 'Télécabine Glaciers entre La Chiaupe et Bellecôte en hiver (février 2024).JPG'],
    ['Glaciers 2/high', 'here', 2025, 'Rémih', 'by-sa 4.0', 'Télécabine des Glaciers @ Glacier de Bellecôte 01.jpg'],
    ['Funiplagne Grande Rochette/high', 'view', 2017, 'Andreas Eichler', 'by-sa 4.0', '2017.01.24.-01-Paradiski-La Plagne-Piste rochette--Blick Richtung Plagne Centre.jpg'],
    ['Chalet de Bellecôte/low', 'here', 2025, 'Rémih', 'by-sa 4.0', 'Télésiège du Chalet-de-Bellecôte.jpg'],
    ['!Olympic bobsleigh track', 'here', 2015, 'Christophe95', 'by-sa 4.0', 'Piste de bobsleigh de La Plagne.JPG'],
    ['Bécoin/high', 'near', 2017, 'DimiTalen', 'cc0', 'Skiers queue for the Crêtes T-bar lift, La Plagne.jpg'],
    ['Blanchets/low', 'here', 2017, 'DimiTalen', 'cc0', 'Plagne Bellecôte front de neige.jpg'],
  ],
  courchevel: [
    ['@Courchevel 1850', 'here', 2019, 'Florian Pépellin', 'by-sa 4.0', 'Télécabine Chenus et Front de neige de Courchevel (décembre 2019).JPG'],
    ['@Moriond', 'far', 2022, 'DimiTalen', 'cc0', 'Courchevel Moriond from Courchevel Village.jpg'],
    ['@Le Praz', 'far', 2025, 'Rémih', 'by-sa 4.0', 'Courchevel Le Praz @ Piste Bozelet.jpg'],
    ['@La Tania', 'far', 2025, 'Rémih', 'by-sa 4.0', 'Tania @ Piste Bozelet.jpg'],
    ['Saulire/high', 'here', 2015, '4net', 'by 3.0', '73550 Les Allues, France - panoramio (25).jpg'],
    ['Jardin Alpin/high', 'view', 2015, 'qwesy qwesy', 'by 3.0', 'Les 3 Vallées, Courchevel - panoramio (1).jpg'],
  ],
};

const COMMONS = 'https://commons.wikimedia.org/wiki/';
/** The photos of a resort by place. `src` is the address that Commons gives for use on other pages. */
export const photos = (resort: string) => Object.fromEntries((PHOTOS[resort] ?? []).map(([spot, shows, year, author, licence, file]) => {
  const name = encodeURIComponent(file.replaceAll(' ', '_'));
  return [spot, {
    shows, year, author, page: `${COMMONS}File:${name}`, src: `${COMMONS}Special:Redirect/file/${name}?width=960`,
    licence: LICENCES[licence], terms: licence === 'pd' ? null : licence === 'cc0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : `https://creativecommons.org/licenses/${licence.replace(' ', '/')}/`,
  }];
}));
