# Data sources and licences

The MIT licence covers the code only. The data keeps its own licences.

| Data | Source | Licence | In this repository |
|---|---|---|---|
| Lift and piste status, snow depth | [LiftRadar](https://liftradar.eu) | CC BY 4.0. Check the original providers' terms before commercial use | Small samples in `test/fixtures/` |
| Lift and piste status, grooming (France) | [open-piste](https://open-piste.raed.workers.dev/), original data from Lumiplan resort bulletins | CC BY 4.0 | Small samples in `test/fixtures/` |
| Avalanche bulletin (France) | [Météo-France](https://meteofrance.com), read through LiftRadar | Licence Ouverte 2.0 | Small samples in `test/fixtures/` |
| Weather forecast | [Open-Meteo](https://open-meteo.com) | CC BY 4.0. The free service is for non-commercial use only | No |
| Pistes and lifts | [OpenSkiData / OpenSkiMap.org](https://openskidata.org), © OpenStreetMap contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) | `data/terrain/` |
| Buildings, roads, car parks, outlines of pistes, rock | [Overture Maps](https://overturemaps.org), mostly © OpenStreetMap contributors, some buildings from Microsoft | [ODbL](https://opendatacommons.org/licenses/odbl/) | `data/terrain/*.scene.gz`, with heights of buildings from IGN LiDAR HD |
| Where lift pylons stand | [Overture Maps](https://overturemaps.org) base/infrastructure, © OpenStreetMap contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) | In the lifts of `data/terrain/*.json` (`scripts/build-pylons.ts`). Lifts without mapped pylons get one about every 150 m |
| Off-piste ways of the Vallée Blanche | [OpenSkiData / OpenSkiMap.org](https://openskidata.org), © OpenStreetMap contributors; six ways picked by hand by their OpenStreetMap number (`src/resorts.ts`) | [ODbL](https://opendatacommons.org/licenses/odbl/) | `routes` in `data/terrain/aiguille-du-midi.json`. A rough course: the glacier moves, and no source here says whether a way is open |
| Height of the top station of the Aiguille du Midi, 3777 m | [Wikipedia](https://en.wikipedia.org/wiki/Aiguille_du_Midi), read on 25 December 2026 | A single fact | `tops` in `src/resorts.ts`. The ground model gives 3735 m beside the needle |
| Montenvers railway | [Overture Maps](https://overturemaps.org) transportation, © OpenStreetMap contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) | In the lifts of `data/terrain/aiguille-du-midi.json` (`scripts/build-railway.ts`) |
| Elevation (France) | [IGN LiDAR HD](https://www.data.gouv.fr/datasets/mnt-lidar-hd) | Licence Ouverte 2.0 | Slope figures, `*.relief.gz` and `*.detail.gz` (ground, and height of trees and buildings) in `data/terrain/`. The page draws a tree of the measured height wherever something at least 3 m high was measured outside the buildings on the map |
| Elevation where the French model ends | [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) | Free use with credit: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved | Parts of `data/terrain/*.relief.gz`, and all of `*.backdrop.gz`: the coarse mountains around resorts that share a valley |
| Photos of places | [Wikimedia Commons](https://commons.wikimedia.org), each by its own author | Each its own: public domain, CC0, CC BY or CC BY-SA, named under the photo with a link | Only names, authors and licences, in `src/photos.ts`. The pictures are not copied |
| Trains at Briançon and in the Chamonix valley | [SNCF](https://transport.data.gouv.fr/datasets/horaires-sncf), the timetable of TGV, Intercités and TER trains (GTFS), renewed every day | [ODbL](https://opendatacommons.org/licenses/odbl/) | No. The job that publishes the website takes out these stations (`scripts/trains.ts`) and publishes `status/trains.json`, under the same licence |
| School holidays (France) | [Ministère de l’Éducation nationale](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/) | Licence Ouverte 2.0 | `data/school-holidays.json` |

Where the cameras are on the map comes from their own pages (Serre Chevalier) and from OpenStreetMap (the others, mostly the place that the name or the picture points to).

Live cameras are only linked: Stations Nice Côte d’Azur (Isola 2000, Auron), Valberg, Serre Chevalier and Vars (Skaping), the pages of the other resorts, and the tourist office of Chamonix, whose legal notice allows links but no frames or copies. Their pictures are not open data. Valberg's legal notice asks that its pages open in their own window, and Skaping reserves all rights.

The photos were picked by hand on 28 December 2026, each checked against where the place is on the map. The page loads them from Commons at 960 px and shows them cut to 16:9; a click opens the whole picture with its author and licence. So the browser of a visitor who opens such a place asks Wikimedia for the picture, without saying which page it came from. If a photo is removed there, it goes from the page too. Pictures of the resorts themselves are not used: their terms do not allow it.

Bus and train times in `src/transit.ts` are facts copied by hand, on 24 December 2026, from the timetables that the operators publish for the winter of 2026-27: [Lignes d'Azur](https://www.lignesdazur.com/preparer-mon-voyage/aller-a-la-montagne/dans-les-stations-de-ski/) (100% Neige, 91, 92), [Zou!](https://zou.maregionsud.fr/zou-neige-vers-valberg-greolieres-les-neiges) (50, 55, 76, 83, 670) and [AltiGo](https://www.monaltigo.fr/lignes/6/horaires) (6) and [Chamonix Mobilité](https://en.chamonix.com/usual-information-services/transports/public-transports) (1, 2 and the ski buses); on 25 December 2026 also Zou! 430, 543, 570, 571 and Navettes Blanches, the ski shuttle of Guillestre, [Altibus](https://www.altibus.com/en/les-fiches-horaires/) (S63 to S83) and the funicular of Les Arcs. The places of the stops come from the operators' open data, read through BusMaps and nice-transports.fr, and for all others from OpenStreetMap.

Lift pass prices and the ways to buy in `src/passes.ts` are facts copied by hand, on 25 December 2026, from the pages of the lift companies: [Isola 2000](https://isola2000.com/en/ski-pass/), [Auron](https://www.auron-skipass.com/fr/), [Valberg](https://www.valberg.com/app/uploads/2024/03/valberg-tarifs-forfaits-hiver26-27-2.pdf), [Serre Chevalier](https://www.serrechevalier-pass.com/fr/grille-tarifaire), [Chamonix](https://domaineschamonix.montblancnaturalresort.com/en/ticketing/chamonix-lepass) and [Les Houches](https://leshouches.montblancnaturalresort.com/en/ticketing/houches-saint-gervais-pass). For the ten resorts added later the price list behind each card is its source (`list` in that file). The age groups of Courchevel were not on its page.

Shops that rent and things to do in `src/services.ts` are facts copied by hand, on 30 December 2026, from the pages of the tourist office of [Isola 2000](https://isola2000.com/annuaire/boutiques-hiver/location-de-materiels-de-glisse/); the words are our own. Their places come from the listings of the tourist offices of [Nice Côte d'Azur](https://www.explorenicecotedazur.com/) and the [Côte d'Azur](https://cotedazurfrance.fr/), the chapel from OpenStreetMap. Where no page gives a place, or two differ, there is none. Prices are not copied.

Whether these copies still hold can be asked of the official pages with `node src/cli.ts check <resort>` (`src/check.ts`). It runs only when somebody asks, reads each page once, and keeps of it only those of our own prices, times and days that stand on it, the names of its price lists and timetables, and the fingerprint of a PDF (`src/said.ts`). It corrects nothing: a page that changed is compared by hand.

How long each of these copies counts as up to date is in `src/fresh.ts`.

For the Aiguille du Midi the prices come from the page of the [tourist office](https://en.chamonix.com/activities/practical-information-about-the-lifts/aiguille-du-midi-cable-car), and the bus lines at Chamonix Sud from the winter guide of the valley, both read on 25 December 2026.

The `.json` and `.scene.gz` files in `data/terrain/` are derived from OpenStreetMap data and are therefore available under the ODbL.

The dashboard uses the typeface [Jost](https://github.com/indestructible-type/Jost) (`web/jost.woff2`), under the SIL Open Font License 1.1, see `web/jost-LICENSE.txt`.
