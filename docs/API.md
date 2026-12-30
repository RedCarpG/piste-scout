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
| `piste-scout/copied` | the hand-copied data: `copied(resort, lang)`, `viewOf(file)` |
| `piste-scout/resorts` | `RESORTS` |
| `piste-scout` | all of these and the parts they are made of |

**`createScout({ store, fetch?, now?, max?, report? })`.** Each address is read at most once an hour and kept in `store`;
please keep it that way, the sources are free. `max` (4) is the most resorts read for one question.

**`ask({ about, resorts, discipline?, level?, date?, lang? })`** returns an `Answer`:

| Field | |
|---|---|
| `about` | `today`, `pistes`, `weather`, `bus`, `pass`, `rental` or `activities` |
| `resorts` | for each resort `{ id, name, group, ok: true, data, text }`, or `{ …, ok: false, error, text }`: one that fails does not stop the others |
| `unknown`, `left` | names that are not here; resorts beyond `max` |
| `text` | all of it in words, in `lang` |

`data` is a `Report` (`src/report.ts`) for `today`, `pistes` and `weather`. For the others it is
`{ resort, transit, pass, services }`, copied by hand, each with `checked` (the day) and `expired`. `services` has `rental` and `activities`, and a word on each list where one is needed: `rentalNote` and `note`.

Give `discipline` or `level` only when the person said so: the pistes are then sorted by how they suit them, else by colour.

## Files on the website

`https://redcarpg.github.io/piste-scout/copied/<resort>.json` (Chinese) and `<resort>.en.json` (English) hold the
timetables, prices, shops and activities, for programs in any language. They are written four times a day:
`{ at, until, views: [{ from, transit, pass, services }] }`. Use the last view whose `from` has passed, and none of them
after `until`.

## When you show an answer

- Say when the data was reported, read or checked. `text` does; with `data` it is up to you.
- What is `null` is not known. It is not 0, not closed and not free.
- With `expired: true`, say that it may be out of date before anything else.
- The avalanche level is only repeated from the bulletin. Never turn it into "safe".
- Buying and booking happen on the official pages. Pass on the links.
