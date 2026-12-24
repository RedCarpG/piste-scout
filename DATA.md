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
| Elevation (France) | [IGN LiDAR HD](https://www.data.gouv.fr/datasets/mnt-lidar-hd) | Licence Ouverte 2.0 | Slope figures, `*.relief.gz` and `*.detail.gz` (ground, and height of trees and buildings) in `data/terrain/`. The page draws a tree of the measured height wherever something at least 3 m high was measured outside the buildings on the map |
| Elevation where the French model ends | [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) | Free use with credit: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved | Parts of `data/terrain/*.relief.gz` |
| School holidays (France) | [Ministère de l’Éducation nationale](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/) | Licence Ouverte 2.0 | `data/school-holidays.json` |

Where the cameras are on the map comes from their own pages (Serre Chevalier) and from OpenStreetMap (the others, mostly the place that the name or the picture points to).

Live cameras are only linked: Stations Nice Côte d’Azur (Isola 2000, Auron), Valberg and Serre Chevalier (Skaping). Their pictures are not open data. Valberg's legal notice asks that its pages open in their own window, and Skaping reserves all rights.

The `.json` and `.scene.gz` files in `data/terrain/` are derived from OpenStreetMap data and are therefore available under the ODbL.

The dashboard uses the typeface [Jost](https://github.com/indestructible-type/Jost) (`web/jost.woff2`), under the SIL Open Font License 1.1, see `web/jost-LICENSE.txt`.
