# Piste Scout

Which pistes are open today, and do they suit your board or skis?

[中文说明](README.zh-CN.md)

Piste Scout combines what ski resorts report (lifts, pistes, snow, avalanche bulletin) with real terrain.
It finds the steepest part and the longest flat of every piste, so it can tell a snowboarder where they
would have to walk, and a beginner which green piste has a steep part.

```
$ piste-scout pistes isola-2000 --discipline ski --level beginner
Isola 2000, beginner ski (open-piste, reported 23 Dec, 06:01)
  good    green scheduled CHASTILLON: groomed; never steeper than 14%
  avoid   green scheduled GRAND TOUR: steepest part 29%; 140 m nearly flat, needs poling
```

**Status: early.** A command-line tool and a local piste map for four resorts in the southern French Alps: Isola 2000,
Valberg, Auron and Serre Chevalier. Alerts, a designed dashboard, and 3D terrain with piste previews are planned.

## Use it

Needs Node 22.18 or later. There is nothing to build. Only the map needs `npm install`.

```
git clone https://github.com/RedCarpG/piste-scout
cd piste-scout
node src/cli.ts status
node src/cli.ts pistes isola-2000 --discipline snowboard --level advanced
node src/cli.ts crowd isola-2000

npm install
node src/cli.ts serve        # piste map at http://127.0.0.1:8765
```

The map colours pistes by difficulty or by how well they suit you, marks long flats, and shows the steepest part
of the piste you pick. It loads no map tiles from other websites and only listens on your own computer.

Add `--json` for machine-readable output. To set defaults, create `~/.piste-scout/config.json`:

```json
{ "resorts": ["isola-2000", "valberg"], "discipline": "snowboard", "level": "advanced", "lang": "en" }
```

## What to know before you rely on it

- **Not live.** The sources read the resorts a few times a day. A lift that just stopped still shows as open. Every line says when its data was reported or read.
- **Crowds are a rough guess.** No public source gives queue lengths. The estimate adds points for school holidays, weekday, weather and running lifts (`src/crowd.ts`). The points are provisional. Foreign holidays are not included. After a day out, `crowd <resort> --log busy` notes how it really was, so the points can be corrected.
- **Not a safety tool.** The avalanche level is repeated from the official bulletin. Always follow the resort's signs and staff.
- **Provisional limits.** "Nearly flat" means below 5% for 100 m or more. Beginners get at most 25% on the steepest 50 m. These limits are estimates and have not been checked on the snow. They live in `src/fit.ts` and `src/geo.ts`.
- **Summer terrain.** Slopes are measured on bare ground, without snow.
- **It does not plan routes.** A piste marked "good" may still only be reachable by a harder one.
- **Some pistes are not matched** to the map. They are listed as `unknown` instead of guessed.
- **Auron** currently publishes no report that the sources can read. You only get its avalanche bulletin and weather.

## Development

```
npm install
npm run check      # types and tests
npm run terrain    # rebuild data/terrain (downloads about 1 GB of map data the first time)
node scripts/build-holidays.ts   # school holidays, once a year
```

To add a French resort, add it to `src/resorts.ts` and run `npm run terrain -- <id>`. Terrain outside France needs another elevation source.

## Licence

Code: [MIT](LICENSE). Data: see [DATA.md](DATA.md); `data/terrain/` is under the ODbL.
