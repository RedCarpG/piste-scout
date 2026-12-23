# Data sources and licences

The MIT licence covers the code only. The data keeps its own licences.

| Data | Source | Licence | In this repository |
|---|---|---|---|
| Lift and piste status, snow depth | [LiftRadar](https://liftradar.eu) | CC BY 4.0. Check the original providers' terms before commercial use | Small samples in `test/fixtures/` |
| Lift and piste status, grooming (France) | [open-piste](https://open-piste.raed.workers.dev/), original data from Lumiplan resort bulletins | CC BY 4.0 | Small samples in `test/fixtures/` |
| Avalanche bulletin (France) | [Météo-France](https://meteofrance.com), read through LiftRadar | Licence Ouverte 2.0 | Small samples in `test/fixtures/` |
| Weather forecast | [Open-Meteo](https://open-meteo.com) | CC BY 4.0. The free service is for non-commercial use only | No |
| Pistes and lifts | [OpenSkiData / OpenSkiMap.org](https://openskidata.org), © OpenStreetMap contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) | `data/terrain/` |
| Elevation (France) | [IGN LiDAR HD](https://www.data.gouv.fr/datasets/mnt-lidar-hd) | Licence Ouverte 2.0 | Slope figures and shaded images in `data/terrain/` |
| School holidays (France) | [Ministère de l’Éducation nationale](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/) | Licence Ouverte 2.0 | `data/school-holidays.json` |

`data/terrain/` is derived from OpenStreetMap data and is therefore available under the ODbL.

The map page uses [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) (BSD-3-Clause), installed through npm.
