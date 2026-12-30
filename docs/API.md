# Using Piste Scout from another program

Everything the dashboard knows about a resort can be asked for without it: on the command line, as code, or as files on
the public website. None of it needs an account or a running server.

Exported names and the fields of the results are only added to, not renamed or removed. New values (a new kind of activity,
for example) can appear at any time, so show what you do not know instead of failing.

## Command line

```
piste-scout weather <resort ...>
piste-scout bus <resort ...> [--date YYYY-MM-DD]
piste-scout pass <resort ...>
piste-scout rental <resort ...>
piste-scout activities <resort ...>
piste-scout day <resort> --date YYYY-MM-DD [--pages] [--since FILE]
piste-scout check [resort ...]
piste-scout link <resort> [place] [--kind <kind>]
```

Several resorts at once compare them. `--lang en|zh` sets the language, `--json` prints the `Answer` described below.
A resort is an id (`isola-2000`), a name, a whole word that only one name has (`isola`), or a valley (`chamonix`) for all
its places. It exits with 2 for an unknown resort or option and with 1 when nothing could be read. `status`, `pistes`
and `crowd` print the data of the day; their `--json` has its own shapes.

## Code

Node 22.18 or later, ES modules, no dependencies. The files are TypeScript that Node runs as it is. Node does not do that
inside `node_modules`, so a program that installs the package needs a bundler that reads TypeScript, such as esbuild.
Install a fixed commit: `git+https://github.com/RedCarpG/piste-scout.git#<commit>`.

```ts
import { createScout } from 'piste-scout/answer';
import { fileStore } from 'piste-scout/store';

const scout = createScout({ store: fileStore('/some/folder') });
scout.find('Chamonix');           // the places it stands for, or [] when it is not clear
const a = await scout.ask({ about: 'today', resorts: ['Isola 2000', 'Valberg'], lang: 'en' });
console.log(a.text);
```

| Entry | What it has |
|---|---|
| `piste-scout/answer` | `createScout`, `findResorts`, `ABOUT` |
| `piste-scout/store` | `fileStore(folder)`; any object with `getItem` and `setItem`, such as `localStorage`, works too |
| `piste-scout/day` | `compareDays`, `dayText`, `dayBrief`, see below |
| `piste-scout/check` | `check`, `pagesOf`, see below |
| `piste-scout/copied` | the hand-copied data: `copied(resort, lang)`, `viewOf(file)` |
| `piste-scout/spots` | `findSpots`, `SPOTS` |
| `piste-scout/resorts` | `RESORTS` |
| `piste-scout` | all of these and the parts they are made of |

**`createScout({ store, fetch?, now?, max?, report?, signal?, pause? })`.** Each address is read at most once an hour and kept in `store`;
please keep it that way, the sources are free. `max` (4) is the most resorts read for one question.

**`ask({ about, resorts, discipline?, level?, date?, lang? })`** returns an `Answer`:

| Field | |
|---|---|
| `about` | `today`, `pistes`, `weather`, `bus`, `pass`, `rental` or `activities` |
| `resorts` | for each resort `{ id, name, group, ok: true, data, text }`, or `{ …, ok: false, error, text }`: one that fails does not stop the others |
| `unknown`, `left` | names that are not here; resorts beyond `max` |
| `text` | all of it in words, in `lang` |

`data` is a `Report` (`src/report.ts`) for `today`, `pistes` and `weather`. For the others it is
`{ resort, transit, pass, services }`, copied by hand, each with `checked` (the day) and `expired`. `services` has `rental` and `activities`, and a word on each list where one is needed: `rentalNote` and `note`. An activity may have a `photo` (`src`, `page`, `author`, `year`, `licence`); show it only with its author and licence.

Give `discipline` or `level` only when the person said so: the pistes are then sorted by how they suit them, else by colour.

## Open the dashboard at a place

What comes after `#` in the address says what to show. It works on the public website and on a dashboard of your own
(`piste-scout serve`), and nothing has to be installed for it:

| Address ends with | Shows |
|---|---|
| `#isola-2000` | the resort |
| `#isola-2000/piste/avenue` | a piste, and in the same way `lift`, `entrance`, `stop` (bus and train), `rental`, `activity`, `camera` |
| `#isola-2000/rental`, `/activity`, `/pass` | the whole list of shops or activities, or the lift passes |

While the page is open, a new `#…` goes there without loading the page again: in a frame, set the address to the same page
with another `#…`. The page takes it out of the address once it has read it, so the same link works twice. A resort that is
not here is ignored; a place that is not here opens the resort and says so.

`scout.locate({ resort, place?, kind?, lang? })` finds the link for a name: `{ resort, resorts, spot, spots, text, hash, url }`.
`text` says what is known about the place (open or not, groomed, opening hours of a shop), with its date.
`url` is on the public website; for another dashboard, put `hash` behind its address. A name is matched whole or by whole
words. When several fit, `spot` is null and `spots` has them all: ask which one is meant. When none fits, `spots` is empty.
Both times `hash` still leads to the resort. Every report has all its places in `spots`: `{ kind, id, name, ref }`. An `id` is
the same in every language, but it is made from the name, so it changes when a source renames the place.

`piste-scout link isola-2000 avenue` prints the address, and with `--json` the object above. It exits with 1 when not exactly
one place fits.

## A day somebody plans

```ts
import { compareDays } from 'piste-scout/day';

const told = await scout.day({ resort: 'isola-2000', date: '2027-01-16', lang: 'en' });   // show told.text, keep told
const next = compareDays(told, await scout.day({ resort: 'isola-2000', date: '2027-01-16', lang: 'en' }), 'en');
for (const c of next.changes) console.log(c.text);                                        // then keep next.told
```

`scout.day({ resort, date, lang?, pages? })` puts together what is known about one day: `weather` (new snow, gusts, rain, temperature
at the top), `opening` (lifts, with the time of the report), `depth`, `avalanche`, `bus` (the ski bus from Nice, where there is
one) and `text`, all of it in words. It never fails because a source does: what could not be read is `null`. It rejects for a
resort or a day that does not exist. The forecast reaches three days ahead, the ski bus six.

`compareDays(told, now, lang)` returns `{ changes, told }`. A change has a `code` (`snow`, `wind`, `rain`, `closed`, `open`,
`lifts`, `avalanche`, `bus`, `timetable`), `text`, a `short` one to say aloud and sometimes a `url`. Only what matters counts (`CHANGE` in `src/day.ts`, provisional),
and what is `null` on either side is never a change. Keep `told` for the next time: small steps then add up until they matter.
Everything is JSON, so it can be kept in a file. `dayBrief(facts, lang)` gives `{ short, detail }`: one sentence for the day before, and a line of details.

With `pages: true` it also compares the few official pages about the buses with our copy, at most once a day, and `pages`
says what differs. That is meant for the last days before a trip, for the resort somebody is going to. A cancelled bus or a
closed road is not in any of this.

Nothing here remembers trips or reminds anybody: when to ask, and how to tell, is up to the program. Three days before is
soon enough to start, and once an hour is the most that brings anything new.

On the command line, `--json` prints the same with a `schema` number (1). `--since FILE` reads an earlier output and adds `changes`
and `told`.

## Do the copies still hold?

```ts
import { check, pagesOf } from 'piste-scout/check';

const found = await check(pagesOf('isola-2000', 'en'), { lang: 'en' });
```

`check(pages, { lang?, now?, fetcher?, signal?, pause? })` reads the official pages behind the timetables, prices, shops and
activities of a resort and compares them with the copy. It needs no AI, writes nothing and corrects nothing. A resort has
from a few pages to a hundred; those of one website are read one after the other, a second apart, so the largest take about
two minutes. Run it when somebody asks,
keep the result (a day is a good time), and do not put it on a timer. It rejects only when `signal` stops it. An older
copy of this code asks the right pages when it takes `pages` from the file on the website.

When somebody asks in a conversation, use `scout.check({ resorts, lang? })` of `createScout` instead. It takes the pages
from the website, keeps what it found in `store` for a day (an hour when most pages failed, ten minutes when all
did; a website that refuses programs does not count as failed), starts again when the copy was corrected, and never runs twice at once: asked again meanwhile, it gives the same check.
It can take minutes, so do not make the person wait for it. It returns
`{ lang, resorts: [{ id, name, group, checked, text }], unknown, left, text }`; `checked` is the result below. `signal` of
`createScout` stops it.

`check` returns `{ at, changed, gone, unread, same, unsure }`, each a list of `{ what, url, reason, values, why }`: `why` is in
words, `reason` a fixed word for programs, `values` the prices (`€49.00`), times (`08:30`), days (`04-18`) or files it is about.

| List | Means | Does not mean |
|---|---|---|
| `changed` | Something we copied is no longer on the page, or the file is another one | that our copy is wrong: somebody has to look |
| `gone` | The page is not there any more | |
| `unread` | The website refused or failed | unchanged |
| `same` | What is in `values` is still there | that nothing was added, or that the rest was compared |
| `unsure` | Read, but nothing to compare | unchanged |

The command line does the same: `piste-scout check isola-2000`, with `--json` a list of these, each with its `resort`.
It takes every resort when you name none: over 600 pages, two to three minutes.

## Files on the website

`https://redcarpg.github.io/piste-scout/copied/<resort>.json` (Chinese) and `<resort>.en.json` (English) hold the
timetables, prices, shops and activities, for programs in any language. They are written four times a day:
`{ at, until, views: [{ from, transit, pass, services }], pages }`; `pages` is for `check`, see above. Use the last view whose `from` has passed, and none of them
after `until`.

## When you show an answer

- Say when the data was reported, read or checked. `text` does; with `data` it is up to you.
- What is `null` is not known. It is not 0, not closed and not free.
- With `expired: true`, say that it may be out of date before anything else.
- The avalanche level is only repeated from the bulletin. Never turn it into "safe".
- Buying and booking happen on the official pages. Pass on the links.
