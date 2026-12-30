# Working on Piste Scout

What it does and how to use it: [README](README.md). Where the data comes from and its licences: [DATA.md](DATA.md).

## The one question

Which resort, when, and which pistes suit my board or skis? Snow, weather, crowds and lifts are reasons for that answer, not pages of their own.

## Rules

- **Say when and from where.** Every value keeps its source and time (`Sourced` in `src/types.ts`). What is missing is `null` or `unknown`, never 0 and never a guess.
- **Not a safety tool.** The avalanche level is only repeated from the Météo-France bulletin (read through LiftRadar), never from open-piste, whose number can differ.
- **Which list of pistes counts:** the one read last decides what is open; open-piste adds the grooming (`src/collect.ts`). Once the lifts have stopped, the day stays as it was last reported while they ran, what was only planned counts as not opened, and the page says so.
- **Names are matched exactly** or by a hand-checked alias in `src/resorts.ts`. No fuzzy matching: a wrong pair shows a closed piste as open.
- **Limits are provisional** (`src/fit.ts`, `src/geo.ts`, points in `src/crowd.ts`). Change them against real days on the snow, and say so in the README.
- **Ask the sources gently:** once an hour each. No advertising or subscriptions: Open-Meteo is free for non-commercial use only. Webcams are linked, never copied. Photos only from Wikimedia Commons, with author and licence, and only when it is certain which place they show.
- **This repository is public.** No trips, places of residence or other personal settings; those live in `~/.piste-scout/`.
- **Complete without any other program.** Whatever answers a question about a resort is built here, as code, on the command line and with `--json`. A plug-in for another program (the author's assistant Cirra is one) only connects it. Exported names and fields are only added to, see [docs/API.md](docs/API.md).

## Where things are

| Part | Files |
|---|---|
| Read the sources | `src/sources/`, `src/collect.ts`, `src/http.ts` |
| Match, judge, plan | `src/match.ts`, `src/fit.ts`, `src/crowd.ts`, `src/route.ts`, `src/places.ts`, `src/notices.ts`, `src/sky.ts`, `src/grades.ts` |
| Ski buses and stops, copied by hand each winter | `src/transit.ts` |
| Trains: taken out of the SNCF timetable when the website is published, read from there by everyone | `scripts/trains.ts`, `src/sources/sncf.ts` |
| Lift passes: prices, shops, how to buy, copied by hand each winter | `src/passes.ts` |
| Rental shops and activities, copied by hand each winter | `src/services/`, one file per region; read through `src/services.ts` |
| How long copies by hand count as up to date | `src/fresh.ts` |
| Compare the copies with the official pages: `src/said.ts` is what those said last time | `src/check.ts`, for a conversation `src/recheck.ts`, `scripts/save-said.ts` |
| Photos of places: file, author, licence, picked by hand | `src/photos.ts` |
| One screen of data | `src/report.ts` |
| Buildings, roads, piste widths, rock | `scripts/build-scene.ts` makes them, `web/scene.js` draws them |
| Heights on the contour map | `web/heights.js` |
| Compass | `web/compass.js` |
| Lamps, blown snow | `web/air.js` |
| Speed test on a real device, `?test` | `web/test.js` |
| Phone arrangement (the earlier one: `?old`) | `web/next.js`, the last block of `web/style.css` |
| Page | `web/`; `web/api.js` talks to the local server, `src/site.ts` replaces it on the public website |
| Questions answered as data and words, in both languages | `src/answer.ts`, `src/say.ts`; the command line uses them through `src/cli-answer.ts` |
| One planned day and what changed about it since | `src/day.ts`; asked through `scout.day` in `src/answer.ts` |
| For other programs | [docs/API.md](docs/API.md): `src/index.ts`; `src/answer.ts`; `src/store.ts`; `src/site.ts` without files or a server; `src/copied.ts`, the hand-copied data on the website as `copied/<resort>.json` |

`src/` runs both in Node and, with the types stripped, in the browser. Whatever `src/site.ts` imports must not use Node modules, and only syntax that can be stripped is allowed (no enums). There are no runtime dependencies; keep it that way.

The art is decided and written down in [docs/DESIGN.md](docs/DESIGN.md): three looks (night, day, contour map) that share one set of rules for colour, lines, signs, buttons and feedback. In each, suitable pistes are gold or orange, what to avoid is red, the rest steps back. Follow it; where it is silent, decide as a designer would and add the rule there. Text on the page exists in English and Chinese (`web/text.js`, `src/text.ts`); both READMEs change together.

Remembering trips and sending alerts are not built here. They belong to a separate plug-in; what is known about a day, and which changes matter, is `src/day.ts`.

## Checking the copies again

Do it for one resort when somebody is going there, not on a timer.

1. `node src/cli.ts check <resort>` asks every official page behind it. No AI and no packages needed.
2. Compare by hand what changed, is gone, could not be read or had nothing to compare. "Same" means that our prices, times and days still stand on the page, not that nothing was added.
3. Correct the copy and its day of checking, then run `npm run said -- <resort>` and commit `src/said.ts`. Save only what you have compared: what is saved counts as right from then on. After adding entries, save too.

## Before pushing

1. `npm run check`.
2. Page changed: look at it on a wide screen and at 390 px, in both languages.
3. A push to `main` publishes the website within a minute or so (`.github/workflows/site.yml`).

Some cloud environments cannot reach the sources or the website. Tests use the samples in `test/fixtures/`, so they pass offline; say plainly when something was not checked against live data.
