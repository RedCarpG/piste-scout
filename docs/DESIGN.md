# The art of Piste Scout

One page, one question: which pistes should I ride? Everything drawn here serves that answer.
It is for anyone. At first it shows all pistes alike, in the colours of their grades, and chooses none. Only a reader who switches to "For me" and gives board and level gets advice: then gold, red and "By fit" appear. One tap on "All pistes" takes it away again; board and level are kept.
These rules hold for the whole page and for all three looks. The values live in `web/style.css` (the names at the top) and in `TONES` in `web/mountain.js`; change them there and here together.

## Three looks

| Look | Idea | Mountain | Words on the mountain |
|---|---|---|---|
| Night (default when the computer is set to dark) | A resort at night. The pistes that suit are lit and their light falls on the snow. | Moonlit, about a quarter darker than a clear night, so that light carries the picture and the ground keeps its shape | Pale, with a dark halo |
| Day (default when set to light) | A painted ski map. | Warm white snow, blue shadow, grey rock, dark green wood | Dark ink with a halo of snow; numbers as full discs with a white rim, like the signs beside a piste |
| Map | A printed sheet. | Paper, soft grey relief, brown contours every 20 m (bold every 100 m, bolder still every 500 m), heights in numbers, pale green wood, no single trees | Italic ink with a halo of paper |

The page follows the computer's setting between night and day until the reader picks a look; the choice is kept. Map is only chosen by hand.

A mark belongs to the picture when it is made of what the picture is made of: light at night, paint by day, ink on paper. A new mark is designed three times, once in each material, never once and recoloured.

## Colour says one thing each

| Meaning | Night | Day | Map |
|---|---|---|---|
| Suits you | gold `#ffcf87` | orange `#ff8f00` | orange `#ee7800` |
| Avoid, a warning | soft red `#ff8f7d` | red `#d61f24` | red `#d61f24` |
| Other open pistes | pale blue `#9ebdee` | blue `#4d80d6` | slate `#667fa3` |
| Lifts | lilac `#ccadff` | near black | near black |
| Leads to a chosen place | pink `#ff80db` | magenta `#b20f82` | magenta `#b20f82` |
| Leaves a chosen place | the gold of what is chosen | orange | orange |
| Cameras | a board in blue `#56c2ff`, dark sign | blue `#0083c4`, white sign | deep cyan `#0f6a94`, white sign |
| Bus stops, stations | no colour of their own: a filled board in ink | same | paper with an ink edge |
| Rental, activities | dark board with a pale edge | white board with an ink edge | paper with a brown edge |
| Ways down that are no pistes | turquoise `#66f2e6` | deep teal `#006b75` | deep teal `#006b75` |
| Closed or unknown | dotted, in the colour of other pistes, fainter | same | same |

- Gold and red are never used for decoration: not for a headline, not for a border.
- Grades keep the colours on the signs (green, blue, red, black). They appear as small dots, and as line colours when all pistes are shown and in "By grade". With "For me" and "By grade" together the colour says the grade and the strength says what suits: see "By grade, for one reader" below.
- Steps under the map (good, fair, poor, bad) have their own four colours and are always paired with a word and bars, so colour is never the only carrier.
- Text on the page meets a contrast of 4.5 to 1 against what is behind it; over the mountain the halo provides it.

## Lines

On the mountain:

| Line | Width | Notes |
|---|---|---|
| Open piste | A faint track, 12.5 m wide on the ground for pistes that suit, or for all in their grades, (never under 3.2 px) and 8 m for the rest (2.2 px), the same on a phone. Arrowheads point down it and drift down slowly, one place in four seconds. On snow and paper the arrowheads are the deeper tone of the colour, on dark ground the lighter | Borrowed from the guide line of a racing game: the light shows which way is down. No solid colour. A soft shadow sets it on the ground; by night the light of the pistes that suit also falls on the snow. The track fades as the view comes near, where the snow itself shows the piste. The arrowheads stand a fixed distance apart on the ground, about 20 to 40 px in the whole view, so coming nearer never puts more of them into the picture, and from near a few are left to tell which way is down; counted over fifteen steps from the whole view inwards, the old spacing by the screen peaked at 1.6 times the whole view. Only beyond the whole view do they go by the screen, doubling their spacing after every second one has faded. From near they are a little fainter. `?fps` in the address shows how many are in the picture. On a small screen the arrowheads shrink to moving dashes |
| What to avoid | a soft-edged line over its piste, only along the flat or steep part | |
| By grade, for one reader | Pistes that suit are drawn as when all are shown. The others keep the colour of their grade but are narrow (8 m, never under 2.2 px) and go down to 40%, closed ones too; on a phone, where lines lie closer, to 30%. The stretches to avoid stay at full strength on them | The key shows the grades, then "Others (faint)" and the warning. With "All pistes" nothing steps back |
| Lift | A firm, straight cable, 1.3 px, with a round station at both ends and an edge that sets it off from snow, trees and pistes: light by day, dark by night. A little thinner (1 px) from near, where the models show. On the printed map the map-maker's sign, a fine line with short strokes across it | From near, the lift itself appears as small models at real size: stations, pylons where the map has them, cabins or chairs going up on one side and down on the other at the pace of a real lift. A cable car has two large cabins instead, one up while the other comes down, and no pylons where the map has none; a mountain railway lies on the ground, with one short train. From afar, small round beads climb the cable slowly: round and upwards, where a piste has arrowheads going down |
| Off-piste route | 2.2 px, long dashes in turquoise with a soft dark edge | Nobody marks, grooms or patrols it, so it has nothing of a piste: no band on the snow, no arrowheads, no light, never gold. It does not take part in "My case", in routes or in the counts. A chosen one is drawn whole, still in turquoise. Its panel says first that it is not a piste |
| Closed | Dots (1.3 px) on a faint thread of the same colour with a soft dark edge | The whole resort must still show where a piste runs, also on a night when all are closed. It has nothing that says it can be skied: no band on the snow, no arrowheads, no light. |
| Chosen piste | The same track, wider (15 m, never under 4 px) and filled with its colour, drawn on over a second. Its arrowheads run down, one place every second; its light falls on the snow beside it, and specks of snow fly off it | The one thing that moves plainly |
| Chosen lift | a firm line with an edge, 2.6 px, and bright beads climbing it, one place in two seconds | |
| Chosen place | What leads there and what leaves from there, each to its own end: pistes 12.5 m wide, never under 3.4 px, filled, with arrowheads; lifts 2.2 px with beads. Closed ones dotted in the same colour. A piste that passes changes colour at the place. Neither colour is one of the grades; the grade is the dot before the name, on the mountain and in the list | All other lines go pale and to 30% |
| Pointed at | Drawn like the chosen one at half its strength: a piste gets its band, its light and arrowheads at half the pace, a lift a firmer cable with slow beads. No specks, and never a filled, firm line | Appears at once |
| Asked about in the key | While an entry of the key is pointed at, or reached with the keyboard, every line of its kind is drawn firmer (pistes 3.4 px and filled, lifts 2.4 px, dotted ones 2.6 px, dotted lifts 1.8 px), and all others go down to a quarter, with their names and signs at a fifth. Arrowheads and beads keep their places and their pace. An entrance or a stop also opens its name, an entrance with the lifts that leave from it. Where the resort has nothing of that kind, nothing steps back | Fades in and out over a sixth of a second; the camera never moves |
| The route | a firm line with an edge, 3 px | |

Motion: what was chosen moves plainly, everything else four times slower and faintly, so the eye is led to one place. Down is arrowheads, up is round beads. Whatever moves is repainted with the pictures the screen shows, at one steady pace, never by a clock of its own: a map that is fast after a click and slow a moment later reads as broken. Every picture where something is chosen, cabins are near or snow blows; every second one on a phone and where only the faint arrows drift. Where the computer cannot keep up it takes one picture more between and tries again after six seconds. Nothing is painted while the page is hidden or the map is out of sight; under reduced motion nothing moves and no specks fly.

The colours of pistes come in two sets, in `SIGNS` and `TONES`: light ones for dark ground, deeper ones for snow and paper, where a light blue would be lost.

Lines far behind what is looked at fade towards the air of the look, as the mountain does.

On the page: one hairline (`--hair`, 1 px) for every divider and panel edge. No second kind of border, no double lines. Signs are drawn with a round 1.6 px stroke on an 18 px grid in controls, and 2 px on the mountain and in the key, where they are smaller against a busy ground. A sign is cut out of the colour of its words, so it follows the look by itself.

## Heights on the printed map

Only the map look has them (`web/heights.js`, `heightSigns()` in `web/mountain.js`). They are printed on the sheet, so they have no plate and cannot be clicked.

| Height | Drawn as |
|---|---|
| Contour line | A number in the brown of the lines (`--line-ink`), lying along its line: 14 px with "m" on the lines of 500 m, 12.5 px on those of 100 m. Never on a piste or a lift, never where the line bends or the ground is flat or a cliff, and not while it would stand nearly upright |
| Summit | A small filled triangle in ink with the height below it, so that the number lies on its own mountain and not on what is behind. To the metre where the finer ground is known, to 10 m beyond it |
| Lift station | The height in ink beside the station. In the whole view only the tops of lifts that climb 250 m or more; within 4.5 km all stations. On a phone only from near. With a part of the resort chosen, only its own |

Each has one fixed place on the ground. Coming nearer adds numbers between those that are there and never moves one. They lie below the veil behind the panels and the title, as the lines do, so towards the edges they pale with the mountain; names and signs, which can be clicked, lie above it. They come last: names, signs and panels take their room first, and a height that is covered fades like a name.

## Compass

| Part | Drawn as |
|---|---|
| Dial | A round sign button, always there: beside the list above the tools, on a phone below "Layers". Its needle is filled towards north and only an outline towards south; the letter for north goes round with it and stays upright. All ink, never red: red is a warning. Pressed, the camera turns the short way until north is up and keeps its place, its distance and its angle. It goes with the panels |
| Ring | Only while the camera turns, and for a second after. One thin line (1.6 px), level around what is looked at, with four small letters in gaps and a small triangle at north. No band and no marks for degrees. Clear on the side of the reader, nearly gone behind the mountain. By night a line of light with a faint glow, by day ink with a white edge, on the map brown ink with an edge of paper. Below the names and the veil; it cannot be clicked. Not on the way to another resort |

## Close up

The further in, the more the mountain becomes a model on a table: small, exact and quiet. Detail never competes with the lines.

| Thing | Drawn as |
|---|---|
| Rock | Where the ground is too steep for snow, sooner where the map says rock. Broken into faces by a pattern; snow stays on the ledges. Within 3 km (2 km on a phone) the ground itself has its measured shape, a point every 4 m |
| Piste | Smooth snow as wide as the piste, a little brighter, a low bank at the edge, strips 5.6 m wide where the map says it is groomed. No colour of its own: the line carries the meaning |
| Building | Real outline and measured height. Nearly rectangular ones up to 20 m wide get a gable roof, others a flat one; snow on the roof as deep as on the ground. Timber, render and stone by chance |
| Road | Real width, dark and cleared, with snow left in places. Tracks and paths lie under the snow |
| Lit windows, street lamps | By night only, a pale warm white, never the gold of a piste that suits. Lamps stand along streets with houses, brighter ones at both ends of a lift that runs. They light the snow around them and do not flicker |
| A village by night | Seen from afar too: a point of light for every house, by its size, light on the snow around it and a faint glow in the air above, stronger while snow or rain falls. All of it stands where the map has houses and streets, never along a piste, so that nothing looks like night skiing |
| Sunrise and sunset | On the day look, for about an hour and a half around them by the real sun: the heights glow, the valley lies in blue shade, the sky is warm. Not while snow or rain falls |
| Glitter | Single crystals about a pixel in size, few, within 2.6 km. They flash as the camera turns and stand still with it |
| Wind | Only when the forecast has gusts of 25 km/h or more at the top, full from 75, and in the direction the forecast gives (from the north-west where it gives none). Plumes off the sharpest ridges that lie across it, and thin streaks that run low over open slopes and pass in gusts. While it snows, less of it; not on the printed map |
| Snow and rain | How much falls must be seen at a glance: light (below 0.7 cm or 2.5 mm an hour) is a few small flakes under a sky that stays bright; heavy (from 2 cm or 7.5 mm) is dense, larger, grey and closes the view. Drops are dark on snow and paper, pale by night |
| Where snow turns to rain | By the height of the mountain, never by the height in the picture: over about 500 m both fall among each other. Below the line the snow lies wet, darker and greyer, with an uneven edge |

By night everything built takes the same moonlight as the trees. On the printed map buildings are plain blocks, roads white with a brown edge, rock a grey tone.

- Within 5 km the corners darken and the top and bottom fifth go out of focus. Names and signs stay sharp. The printed map has neither.
- Outside the finer ground the mountain is only known roughly. There it goes out of focus, over the first 700 m, more where its rough points are larger in the picture, and into thin haze further out. On the printed map only the haze. Nothing of the resort lies there, and lines, names and signs stay sharp.
- Only what is chosen moves clearly. Everything around it stands still or moves faintly.
- In heavy snow (more than 0.7 cm an hour, full from 2) fog covers the mountain away from the open pistes and lifts; within about 400 m of them it stays clear. Names lie above it.
- A computer that stutters gets the coarse ground back, without being asked.
- While the camera rests, all that stands still is drawn once and kept. What moves (arrowheads, cabins, snow, rain) is drawn over it.

## Shapes and sizes

- Spacing in steps of 4 px. The edge of the page is 40 px, 18 px on a phone.
- Corners: 10 px for a panel, 7 px for what sits inside one, half the height for names and numbers. Nothing else is rounded.
- Type: Jost. 13 px names on the mountain (11.5 on a phone), 14 px secondary, 15 px body, 17 to 25 px headings, 34 px figures, 46 and 92 px for the one name and the one number that matter. Weight 300 for the large sizes, 400 for text, 500 to 600 for what is on or chosen. Numbers have equal widths.
- A camera opens a small window beside its sign, never over it. It stays with the sign while the mountain moves; the cross, Escape or a click on the mountain closes it. A stop opens the same window with its timetable, a railway station with a row of days and arrivals or departures, of today only those still to come, in a list that scrolls by itself; on a phone that one always hangs below its sign, because it is tall. The lift pass opens it too, from the words "Lift pass" under the name of the resort: a pass is good for the whole resort, so it has no sign on the map. That window stands beside the name, clear of it, and on a phone on the sheet. "Rental" and "Activities" stand beside "Lift pass" and open the same window with a list. While it is open its places stand on the mountain, and go with it, unless they are switched on in the key: that is off at first, because fifteen shops in one village crowd the map. So this window lies over the key, below the name, and leaves the village free. A name in the list brings its place out and into the picture; a sign brings out its entry. An entry without a sure place has no sign and its name is no button. An activity with a photo of its own on Wikimedia Commons shows it under its entry. There is no other window of this kind.
- Signs beside the pistes are boards of one shape and size, and how much each stands out follows how it is used: a camera shows the snow of this moment and is the only one in colour; a stop is filled with ink; a shop or an activity, of which there are many, is only an outline. A new kind of sign takes one of these three places; none gets bigger or brighter to be seen.
- An activity has the sign of its kind, the same on the map and in the list; every kind needs one (`test/signs.test.ts`). Shops that would stand within the width of a sign of each other are one sign with their number, and several kinds of activity together have the general sign. Coming closer takes them apart. Shops and activities that are switched on take only the room that names, letters, stops and cameras leave, so a few may be missing from afar; the list has them all. Choosing one opens a window beside it with that shop, or all that the sign stands for, and a way to the whole list.
- A place where lifts and pistes meet is a small ring in ink. Those with a lift station always show, meetings of pistes only from near; a ring gives way to letters, stops, cameras and, on a phone, numbers. Chosen, it opens its name, and the list beside the mountain becomes two: what leads there, what leaves from there. An entrance answers in the same way.
- A photo of a place or an activity stands under its name, 16:9, at most 360 px wide, corners 7 px, without frame, shadow or tint in any look. Under it, dim and small: what it shows (the place itself, the view from here, right beside it, seen from afar), the year, author and licence. A summer or an old photo is fine because the year is there. It never covers the key: in a low window it shrinks, then goes. Its room is kept while it loads, then it fades in. A place without a photo that is surely of it has none, and nothing says so.
- What was copied by hand (timetables, prices, shops) says at the end of its window when it was checked. Once that is too long ago (`src/fresh.ts`), the window begins with that instead, in the colour of a warning, and keeps its contents.
- Letting go of a choice, on an empty place or in a list, never moves the camera. Only "Whole resort" brings the first view back.
- Nothing is pinned to the edge of the picture. A place far outside the map (Nice) is named in the window of the stop that serves it. The key is a table: a quiet word on the left (pistes, lifts, start, stops, show), its signs on the right, all beginning on one line, one kind to a row.
- While its kind is switched on, every stop of the part that is shown is also in the key, below the entrances: choosing it there opens its window and brings it into the picture.
- Panels over the picture are glass (`--glass`) with a hairline and a soft shadow. They never get a solid fill: the mountain is the page.

## Controls

There are six kinds, and a new control must be one of them.

| Kind | Looks like | Used for |
|---|---|---|
| Switch | Choices side by side in one glass panel, the one that is on lit | Things that are one of several: all pistes or for me, board, level, look, pistes or route |
| Key switch | Like a switch, but each choice has its sign and can be on or off by itself; off, the sign fades | Signs that can be taken off the map: cameras, bus stops, stations, rental, activities. It explains the sign and controls it, so it stands in the key; on a phone it stays right below the picture |
| Sign button | A sign alone, in a glass panel with its neighbours | Actions on the picture: zoom, turn, north up (the dial of the compass) |
| Handle | An arrow alone at the edge of the window, a glass tab when pointed at; once the panel is away, a tab with its name | Putting the key or the list away and getting it back; remembered for the next visit. Not on a phone, where nothing lies over the picture |
| Text link | Underlined words; "Lift pass", "Rental" and "Activities" have their sign before them, the same board as on the map | Going somewhere or showing more |
| List to choose from | The choice in words with a small chevron; the list opens under it on a plate (`--plate`) with round corners, the choice that is on lit and ticked, the one pointed at a shade lighter | One of many, or of a number that will grow: the resort, a stop on the route. Never the browser's own list, which cannot wear the three looks (`chooser` in `web/app.js`) The resorts stand in four groups by region, in two columns, on every screen, so that all are seen at once; the comparison below keeps the same groups |

"About" and the language are plain words at the end of the top bar, quieter than the controls. "About" opens the only window that covers the page: what this is, its data and its author. It closes with ×, Escape or a click beside it.

The six figures under the map are buttons with a small arrow. Choosing one brings it to the top of the window and shows its details below; the chosen one has a faint fill and a gold line. Choosing it again, or ×, shows the main points of today instead, and the page stays where it is. On a phone the details themselves come to the top, with a switch of the six signs above them. Details only show what the sources say, with source and time at the end; a name that is on the map leads there.

A row in a list is a button over its whole width.

Sizes: 34 px high with a mouse; at least 44 px for a finger (38 px inside a switch that has its own panel around it). The tools on the picture are 44 px wide and 40 px high on a phone, inside their glass.

### The phone

A window up to 760 px wide, or a touch screen no more than 500 px high, gets its own arrangement (`web/next.js`). The one before it, a long page with the mountain on its upper half, is still there with `?old` in the address, for comparing.

- The mountain fills the screen and never scrolls away. A finger on it moves the mountain and nothing else.
- Everything else is on one sheet at the bottom, which rests at three heights: a strip of 104 px, a little under half the screen, and all but 128 px. Pulled anywhere, it follows the finger and settles at the nearest rest, or the next one in the direction of a pull of more than 44 px. At full height its contents scroll and only the grip pulls; a touch on the mountain brings it back to the middle.
- The sheet goes where it is needed by itself: to the middle for a piste, a place, a camera or a stop, so that the mountain shows above what is said about it; to the top for the details of a figure.
- At the top of the sheet stand, in this order: what is chosen, the six figures in one line that is pushed sideways, pistes or route, all pistes or mine, the list, and below it what was at the bottom of the page. For a route the list comes first.
- The picture is as large as the screen is wide allows and is centred in what the sheet leaves free, up to the middle rest.
- What the map shows and how it is painted (cameras, stops, the three looks, the key) are behind one button under the links, "Layers". Turning and zooming have no buttons there: two fingers do it. "Whole resort" stays.
- Held sideways, the sheet stands at the right from top to bottom, 42% of the width (300 to 400 px), and its contents always scroll. Its grip is on its left edge: a tap or a pull pushes it out to the right, where 28 px of it stay. The resort is fitted into what the sheet leaves free. The name gets smaller, and the lift pass, rental and activities go to the bottom left, because so low a picture can spare only three lines at the top. Turning the phone keeps what was open and fits the resort anew.
- Names of entrances, lifts and pistes in the pickers of a route are never cut: a long one takes a second line. This holds on wide screens too.

On a phone the back key undoes the last thing opened, one at a time: an open list, the layers, the window of a camera or a stop, the details of a figure, what was chosen on the mountain, hidden panels. Only with nothing open does it leave the page. The words at the top of the picture stand on a veil that is firm behind them and lets go below, in every look, because close up lines and signs pass under them; signs give way to the two links at the top right as they do to panels. The page keeps clear of the cut-outs of the screen.

## Feedback

Every control answers in the same four ways.

| State | Answer |
|---|---|
| Pointer over it | Words in full ink, a faint fill (`--soft`); a name on the mountain gets a plate and its line a white edge |
| Pressed | 3% smaller for as long as it is held |
| Keyboard focus | A 2 px ring, 3 px away, in gold at night and blue in the light looks |
| On, or chosen | Lit fill in a switch; gold words and a gold line under a row; a plate with a ring around a name |

- Changes take 120 ms; names on the mountain fade over 220 ms; the camera flies for about a second. Nothing bounces. With "reduce motion" set, everything changes at once.
- Nothing jumps or flashes. Whatever changes more than its own button (whose map it is, board and level, colours, look, part, language, resort, signs) goes through `smoothly()` in `web/app.js`: the old picture, mountain included, fades into the new one in 320 ms, and blocks that move slide there. What is chosen stays chosen and the camera stays where it is. A word like "Loading" shows only when something takes longer than 600 ms.
- A piste is drawn from the side with length and height to the same scale (`hill()` in `web/app.js`), so a steep one looks steep and a gentle one flat; without room for its height the drawing gets narrower, never flatter. The ground below is shaded in the colour of the text, the stronger the steeper, full at 60%: no piste colours, which mean difficulty. The thick stretch is the steepest 50 m. A route of several kilometres would be a flat line, so its heights are drawn taller by a whole number that is written beside it.
- "Hide panels" (`only()` in `web/app.js`, key H) takes every panel away and lets the picture fill the window. The mountain keeps its size and, on a computer, its place; on a phone it glides to the middle. One button stays, "Show panels"; Escape does the same. Something chosen meanwhile says what it is in a small plate at the bottom left. The mark of made-up weather never goes away. A new visit starts with the panels.
- A scroll bar runs outside the column it belongs to, about 10 px from the rows, and the rows keep their width with or without it.
- A switch stands next to what it changes. "All pistes / For me" is the first line of the key, and board, level and colours open right beside and below it.
- A choice shows at once in the control; the mountain follows.
- What cannot be used is absent, not grey.
- While data loads, the line under the resort's name says so; when it fails, it says so there in the warning colour, in words. No pop-ups.
- Demos and estimates are labelled as such next to the value.

## When adding something

1. Is it one of the meanings in the colour table? Use that colour. If not, it is ink or dim ink.
2. Is it one of the four controls? If not, reconsider the feature before the control.
3. Use the named colours in `style.css`, never a new hex value inside a rule. A new name gets a value in all three looks.
4. Look at it in the three looks, on a wide screen and at 390 px, in both languages.

## The mark and the first page

The mark is a wide peak with two small arrowheads running down inside it, on the navy of the night look: the white line is the mountain, the gold ones the way down that suits. It is drawn with the arrowhead's own round-ended line and nothing filled. The peak is clearly wider than the arrowheads; at the same width the two made a diamond that read as a square when small. It still reads at 16 px. `web/icon.svg` is the source; `icon-180.png`, `icon-512.png` (no rounded corners: phones cut their own) and `share.png` (1200 x 630, for links) are pictures of it and are made again by hand when it changes.

The first page (`#veil` in `web/index.html`) stands over everything until the mountain is drawn. It needs nothing but that file, so it is there before the styles and the code. It takes the look and the language of the last visit. Its bar is true: each part (the code, today's report, pistes and lifts, the heights by the bytes that have arrived, the first picture) counts for about its share of the wait, and the word under it names what is still awaited. It leaves as soon as the mountain is there, with a fade and never a fixed wait. If the report or the page itself cannot be fetched it says so and offers to try again. Choosing another resort does not bring it back, but covers the picture alone in the same manner (`#shift`): the name of the resort asked for, the same true bar, and the word for what is awaited. The panels step back and the figures below fade, since they still belong to the resort that is leaving; the name stays, to choose another by. Nothing under the cover changes before it is fully there, and it lifts only when the mountain is whole, houses and fine ground included (at most 8 s are waited for those). A later choice takes over the cover; a failed one says so on it and offers to try again or to go back to the resort that was there.

Resorts that share a valley (`shared` in `src/resorts.ts`) stand in one landscape. A coarse relief of the whole valley (`*.backdrop.gz`, about 90 m a point, no wood and no houses) is always behind the resort, in the colours of the look and a little quieter, and the rim of the resort goes into it instead of into the sky. It is distance, never a place to read: nothing is named or marked on it.

Behind that, and behind every resort that has no valley of its own, lies one much coarser relief of all the mountains the resorts stand in (`alps.backdrop.gz`, about 420 m a point), with bare land below the snow and the sea as sea. It is asked for after the first picture. With it a change between any two resorts is the same journey: the further apart they are, the higher the camera goes, up to where both are in the picture, and the heading and the tilt never jump. Until it has arrived, a change between resorts that share no valley is covered as before. A flat map seen from above is not used for this. From that high the soft focus and the thin haze kept for what lies outside the resort let go, so that the mountains below are sharp.

The camera never comes to rest over mountains that are only coarse. Between resorts far apart the journey is one sweep of about five seconds: the next resort takes its place half way, high up, where the camera is fastest and neither resort is more than a speck. Nothing may hold the picture while the camera travels. What a resort needs is worked out ahead and in small pieces, a few milliseconds with each picture: its ground and pistes during the first half of the journey, its houses and roads as it comes nearer, the heights on the contour map after that. What is found late (houses, lamps, the numbers on the contours) joins the picture when it is there. Should a picture take long all the same, whatever is moving waits for it and goes on from where it was; it never jumps ahead.

The mountains around are only for the journey. While the camera rests in a resort they would only look coarse next to it, so mist lies around the resort as it did before; the mist parts as the camera lifts and closes again over the last part of the way down. Lines, glows and lift stations fade out when the camera is so far that they would run into one blot (from 1.7 to 2.6 times the distance of the whole view) and come back as it nears; over the whole resort they are always at full strength.

Nothing of the interface leaves or returns at once. Panels, buttons and the names on the mountain take 0.4 s, each to and from its own side (left, right, or down), whether a journey sends them away or the visitor hides them; on a journey they start back just before the camera lands, so that both come to rest together.

A change between two such resorts is a journey, not a cover (`near()` and `passing` in `web/app.js`, `rise()`, `toward()` and `load()` in `web/mountain.js`). The camera rises while the next resort is fetched, travels to it with the heading it will have there, and comes down; it never stops on the way, because a flight that takes over from another keeps its speed. The resort that is left keeps its pistes until the camera has almost arrived, then goes into the mountains around it, and the next one comes out of them; one takes the place of the other while neither is seen. Nothing still is ever laid over a moving picture. A small plate at the bottom names where it goes and shows the true progress; the panels come back on arrival. A failure covers the picture like any other change. With "reduce motion" set, and between resorts that do not share mountains, the cover is used.
