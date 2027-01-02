<img src="web/icon.svg" width="72" alt="">

# Piste Scout

Which pistes are open today, and do they suit your board or skis?

**[Open the dashboard](https://redcarpg.github.io/piste-scout/)** · [中文说明](README.zh-CN.md)

Piste Scout combines what ski resorts report (lifts, pistes, snow, avalanche bulletin) with real terrain.
It finds the steepest part and the longest flat of every piste, so it can tell a snowboarder where they
would have to walk, and a beginner which green piste has a steep part.

```
$ piste-scout pistes isola-2000 --discipline ski --level beginner
Isola 2000, beginner ski (open-piste, reported 23 Dec, 06:01)
  good    green scheduled CHASTILLON: groomed; never steeper than 14%
  avoid   green scheduled GRAND TOUR: steepest part 29%; 140 m nearly flat, needs poling
```

![Isola 2000 at night: real terrain, suitable pistes in gold](docs/dashboard.jpg)

**Status: early.** A command-line tool and a local dashboard for 19 places in the French Alps, in four groups: near Nice Isola 2000, Valberg, Auron and Val d'Allos; in the southern Alps Serre Chevalier, Vars, Risoul and Puy-Saint-Vincent; in the valley of Chamonix Brévent-Flégère, Grands Montets, Balme, Les Houches and the Aiguille du Midi; and in Savoie Val Thorens, Tignes, Val d'Isère, Les Arcs, La Plagne and Courchevel. Trips and alerts are left to other programs, see [docs/API.md](docs/API.md).

## Use it

Needs Node 22.18 or later. There is nothing to build or install.

```
git clone https://github.com/RedCarpG/piste-scout
cd piste-scout
node src/cli.ts status
node src/cli.ts pistes isola-2000 --discipline snowboard --level advanced
node src/cli.ts crowd isola-2000
node src/cli.ts bus auron    # also pass, rental, activities, weather
node src/cli.ts day isola-2000 --date 2027-01-16   # a day you plan; --since says what changed
node src/cli.ts check isola-2000   # do the official pages still say what was copied from them?
node src/cli.ts serve        # dashboard at http://127.0.0.1:8765
```

The dashboard shows the real mountain, at its true height, in three looks: night with the suitable pistes lit, a painted map by day, and a printed contour map with the heights of contour lines, summits and lift stations. It follows your computer's light or dark setting until you choose one with the three signs at the top. At first it shows all pistes alike, in the colours on the signs (green, blue, red, black). Switch to "For me" and choose board or skis and your level, and colour answers one question: which piste should I ride?
Gold ones (orange by day and on the contour map) suit you, red marks what to avoid, the rest is blue, closed pistes are dotted. Lifts are purple by night and black in the other two looks, with a sign
for the kind; lettered pins are the entrances. Open pistes carry their names; closed ones show theirs when you zoom in or point at them. "By grade" keeps the advice in the list but gives the lines the colours on the signs, and "All pistes" goes back to the start. The key on the left switches cameras, bus stops and stations on and off. Drag to move, drag with the right button to turn, scroll to zoom (on a phone: one finger moves, two zoom, turn and tilt), and click a line, a name or a sign for its details. The compass shows where north is; click it to turn north up. Click a small ring, where lifts and pistes meet, or an entrance to see what leads there (pink) and what leaves from there (gold or orange), each in its own list; what is not open is dotted. Click an empty place to choose nothing; the view stays as it is, and "Whole resort" brings everything back into the picture. The small tabs at the edges put the key and the list away; "Hide panels" (or the H key) hides everything but the mountain, and Escape brings it back. A phone has no room for names: there the longest pistes (with "For me", those that suit you) carry numbers, the same as in the list below, and choosing one shows its name and the lifts next to it. Serre Chevalier is long, so it is shown in four parts, one per entrance, or whole. It needs a browser with WebGL 2, loads nothing from other websites and only listens on your own computer.

Add `--json` for machine-readable output. Other programs can use the same answers as code or as files: [docs/API.md](docs/API.md). An address such as `…/piste-scout/#isola-2000/piste/avenue` opens the page at a place, and `node src/cli.ts link isola-2000 avenue` prints it. To set defaults, create `~/.piste-scout/config.json`:

```json
{ "resorts": ["isola-2000", "valberg"], "discipline": "snowboard", "level": "advanced", "lang": "en" }
```

## What to know before you rely on it

- **Not live.** The sources read the resorts a few times a day. A lift that just stopped still shows as open. Every line says when its data was reported or read.
- **Crowds are a rough guess.** No public source gives queue lengths. The estimate adds points for school holidays, weekday, weather and running lifts (`src/crowd.ts`). The points are provisional. Foreign holidays are not included. After a day out, `crowd <resort> --log busy` notes how it really was, so the points can be corrected.
- **Photos of places.** Many entrances, lift stations and stops, and a few activities, show a real photo when chosen, from Wikimedia Commons, with what it shows, its year, author and licence. They are not live, and some are from summer. Places without a photo that is surely of them have none.
- **Cameras are links.** A camera on the map opens a small window beside it, with a link to the resort's own live picture. It says which views are panoramas or go all the way round; those are turned on the resort's page. On the map most stand only roughly in their place, which the page says; four have no sign because nothing tells where they are. On a phone they are off until you switch them on below the picture. No resort here clearly allows showing them on other pages, so none are copied or embedded, and the crowd estimate does not use them.
- **Buses and trains are copied timetables, not live.** Each resort shows its stops on the map and in the key. A stop opens a small window with the ski bus from Nice (Isola 2000, Auron, Valberg) on each of the next seven days, where to get on, the last hour to book and the regular lines with links. Times were read from the operators' leaflets for the winter of 2026-27 on 24 December 2026 (`src/transit.ts`) and have to be renewed every season. The trains of Briançon and of the Chamonix valley are the exception: the planned times of the next days come from the open timetable of the French railways, renewed four times a day, still without delays. Changes, full buses and closed roads are not shown.
- **Lift pass prices are copied, not live.** "Lift pass" under the name of the resort opens a small window: today's list price by age, how to buy, where the hands-free card comes from, a cheaper or wider pass, and links to the official shop. Nothing is sold here. Prices were read from the lift companies' own pages on 25 December 2026 (`src/passes.ts`) and have to be renewed every season. Where a shop moves its price from day to day, both ends are shown; for weeks whose price was not checked there is none. Offers of the day are not shown.
- **Rental and activities are copied, not live.** "Rental" and "Activities" under the name of the resort list the shops that rent boards and skis, and what there is to do beside skiing: where, when, and a link for prices and booking. While a list is open its places stand on the map; "Rental" and "Activities" in the key keep them there. Shops close together share one sign with their number. Copied from the tourist offices' pages on 30 December 2026 (`src/services/`).
- **Old copies say so.** Timetables count as up to date for 45 days after they were checked, lift pass prices for 30, shops and activities for 60, and nothing after the season (`src/fresh.ts`, provisional). After that the window begins with a warning, and programs get `expired: true`. `piste-scout check <resort>` (add `--json` for programs) then reads the official pages and says which of the copied prices, times and days are no longer on them, which pages are gone and which could not be read. It runs only when you ask and corrects nothing. "Unchanged" means that what was copied still stands there; something new on the page is not noticed.
- **A day you plan.** `day <resort> --date …` shows the forecast, the lifts and the ski bus of one day. Save it with `--json > day.json` and run it later with `--since day.json` to read only what changed enough to matter: 10 cm of snow, gusts over 60 km/h, rain, a closed resort, a quarter of the lifts, other bus times (`src/day.ts`, provisional). It reminds nobody by itself, and does not know of cancelled buses or closed roads.
- **The six figures open.** Choosing one shows its details below the map: each lift with its planned hours, each piste, snow depth at all resorts, the forecast by the hour for up to four days, the avalanche bulletin by height, or crowds for seven days with the cameras. Hours of lifts are what the resort plans, as open-piste passes them on; where only LiftRadar has a list there are none.
- **Not a safety tool.** The avalanche level is repeated from the official bulletin. Always follow the resort's signs and staff.
- **Steps under the map** (few, partly, mostly open; thin, fair, deep) are provisional and live in `src/grades.ts`. The avalanche words are those of the official scale.
- **Provisional limits.** "Nearly flat" means below 5% for 100 m or more. Beginners get at most 25% on the steepest 50 m. These limits are estimates and have not been checked on the snow. They live in `src/fit.ts` and `src/geo.ts`.
- **The snow on the mountain is a drawing of the report.** The depth at the base and at the top is interpolated in between; bare ground shows where it is thin, first where it is steep. How thin (6 to 30 cm) is provisional. Without a reported depth the mountain is all white. Snow and rain fall in the picture when the forecast for this hour says so; rain below about 300 m under the freezing level, which is provisional too (`src/sky.ts`). How dense they fall follows the forecast amount; what counts as light, moderate and heavy is provisional (`web/weather.js`). Wind follows the forecast gusts and direction at the top; from 25 km/h (provisional, `web/air.js`) it blows snow off the ridges and over open slopes; cloud and haze are drawn, not measured (`web/weather.js`). To see it on a dry day, add `?weather=light`, `snow`, `heavy`, `mixed`, `drizzle`, `rain`, `wind` or `dusk` to the address; the page then says that it is a demo.
- **Close up, some things are drawn and not known.** Outlines of buildings, roads and rock come from the map and heights of buildings from the laser scan where it saw them. Colours, windows and roofs are made up. The width of a piste is the one on the map (most of Serre Chevalier), else the gap in the wood, else 22 m. Roads are shown as cleared, tracks and paths as snowed under; neither is a report.
- **How smooth it is on your phone is not known until you measure it.** Add `?test` to the address: the page turns, zooms, changes its look and chooses a piste by itself for about half a minute, then shows how many pictures a second the screen got, with a button to copy the result. Nothing is sent anywhere.
- **On a phone the mountain fills the screen,** and the lists and figures are on a sheet you pull up from the bottom, or beside it at the right when you hold the phone sideways. The earlier long page is still there with `?old` in the address. It has not been timed on real phones yet.
- **Summer terrain.** Slopes are measured on bare ground, without snow.
- **"Good" is about the piste itself.** The way there may lead over a harder one; see "Route".
- **Some pistes are not matched** to the map. They are listed as `unknown` instead of guessed.
- **The resort decides the colour of a piste.** Where OpenStreetMap has another one, the map shows that of the resort's report. Known cases are written down in `colours` in `src/resorts.ts` and hold without a report too. Pistes that no report names keep the colour of OpenStreetMap.
- **Linked resorts are kept apart.** Vars and Risoul, and Tignes and Val d'Isère, are one ski area each on the map but report for themselves, so the map is cut along the ridge between them (`divide` in `src/resorts.ts`), and a route does not cross it. The same goes for links to resorts that are not here. Val d'Allos is La Foux only: Le Seignus sells its own pass and is in no report.
- **Large resorts report parts of pistes** ("Arpette 1", "Orange haut") that the map does not divide. Those are listed without a line on the mountain, as one part can be open and the other closed. Most often at Les Arcs.
- **Snow at the base is measured in the resort.** The page says how high. Les Arcs also reports the town of Bourg-Saint-Maurice at 800 m; that figure is left out, and Arc 1600 counts instead. Valberg reports only the village, so that is shown as the base and not as the top.
- **Chamonix is five places**, as no piste joins them. They share one report: lifts and pistes are counted for each, and the snow depth is the one measured in that place, not the highest of the valley (Aiguille du Midi at 3842 m). Nobody reports a depth at their base. For Brévent-Flégère it is the depth at Brévent; Flégère reports its own, which is not shown. Which lift belongs where only open-piste says, so without it no list is shown. Planards and La Poya, two small slopes in the valley, are left out.
- **The Aiguille du Midi has no pistes.** The page shows the cable car, the Montenvers railway, the Mer de Glace gondola and, as dashed lines, the Vallée Blanche and its variants. These are glacier routes that nobody marks, grooms or patrols: they are never recommended, never counted and never part of a route, no source says whether they are open, and the page links to the operator and to the safety advice of the tourist office. The way from Helbronner in Italy is left out.
- **Auron** currently publishes no report that the sources can read. The dashboard shows how its pistes suit you, but not which are open.

### Routes

Choose "Route", then where to start and where to go: an entrance, the top of a lift or a piste, with stops in between if
you like. The way uses only what is open today, goes up by lift and down by piste, and avoids long flats and drag lifts on a snowboard
and slopes that are too steep for your level where it can. If there is no way, it says what would have to open. Times are
rough and leave out queues. Links that no report mentions are marked. The code is `planRoute` in `src/route.ts`.

## The public website

It is the same dashboard without a server: the code in `src/` runs in your browser, which reads LiftRadar and Open-Meteo
itself, at most once an hour. open-piste cannot be read from other websites, so a scheduled job saves its piste lists
four times a day (`.github/workflows/site.yml`). Crowd notes stay in your browser. GitHub pauses the schedule after 60
days without a change to the repository; turn it on again on the Actions page.

## Development

```
npm install
npm run check      # types and tests
npm run terrain    # rebuild pistes and lifts (downloads about 1 GB of map data the first time)
npm run relief     # rebuild the mountains of the 3D view (about 90 MB the first time)
node scripts/build-railway.ts   # add the Montenvers railway again, after npm run terrain and relief
npm run backdrop   # rebuild the coarse mountains around resorts that share a valley (Chamonix)
npm run backdrop -- alps   # rebuild the much coarser Alps behind every resort; run it again after adding a resort
npm run detail     # rebuild the finer ground and trees around the pistes (about 100 MB)
npm run scene      # rebuild buildings, roads, piste widths and rock (about 100 MB the first time)
node scripts/build-site.ts       # the public website, into _site/
node scripts/build-holidays.ts   # school holidays, once a year
```

To add a French resort, add it to `src/resorts.ts` and run `npm run terrain -- <id>`, then `npm run relief -- <id>`, `npm run detail -- <id>` and `npm run scene -- <id>`. Terrain outside France needs another elevation source.

## Licence

Code: [MIT](LICENSE). Data: see [DATA.md](DATA.md); the pistes in `data/terrain/` are under the ODbL.
