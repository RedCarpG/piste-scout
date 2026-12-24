# The art of Piste Scout

One page, one question: which pistes should I ride? Everything drawn here serves that answer.
These rules hold for the whole page and for all three looks. The values live in `web/style.css` (the names at the top) and in `TONES` in `web/mountain.js`; change them there and here together.

## Three looks

| Look | Idea | Mountain | Words on the mountain |
|---|---|---|---|
| Night (default when the computer is set to dark) | A resort at night. The pistes that suit are lit and their light falls on the snow. | Moonlit, about a quarter darker than a clear night, so that light carries the picture and the ground keeps its shape | Pale, with a dark halo |
| Day (default when set to light) | A painted ski map. | Warm white snow, blue shadow, grey rock, dark green wood | Dark ink with a halo of snow; numbers as full discs with a white rim, like the signs beside a piste |
| Map | A printed sheet. | Paper, soft grey relief, brown contours every 20 m (bold every 100 m), pale green wood, no single trees | Italic ink with a halo of paper |

The page follows the computer's setting between night and day until the reader picks a look; the choice is kept. Map is only chosen by hand.

A mark belongs to the picture when it is made of what the picture is made of: light at night, paint by day, ink on paper. A new mark is designed three times, once in each material, never once and recoloured.

## Colour says one thing each

| Meaning | Night | Day | Map |
|---|---|---|---|
| Suits you | gold `#ffcf87` | orange `#ff8f00` | orange `#ee7800` |
| Avoid, a warning | soft red `#ff8f7d` | red `#d61f24` | red `#d61f24` |
| Other open pistes | pale blue `#9ebdee` | blue `#4d80d6` | slate `#667fa3` |
| Lifts | lilac `#ccadff` | near black | near black |
| Cameras | ice `#a9e2ff` | deep cyan `#0f6a94` | deep cyan `#0f6a94` |
| Closed or unknown | dotted, in the colour of other pistes, fainter | same | same |

- Gold and red are never used for decoration: not for a headline, not for a border.
- Grades keep the colours on the signs (green, blue, red, black). They appear as small dots, and as line colours only in "By grade".
- Steps under the map (good, fair, poor, bad) have their own four colours and are always paired with a word and bars, so colour is never the only carrier.
- Text on the page meets a contrast of 4.5 to 1 against what is behind it; over the mountain the halo provides it.

## Lines

On the mountain:

| Line | Width | Notes |
|---|---|---|
| Open piste, by day | One stroke of a loaded brush: its width breathes, its rim is darker, and it lifts to a point at both ends. A soft shadow in place of an edge. 5.75 m on the ground for pistes that suit or are graded (never under 2.3 px, 2.5 on a phone), about half for the rest | Each look draws its lines the way its picture is made; only colour and meaning are shared |
| Open piste, by night | Light: a soft pool 9 m wide that falls on the snow and fades towards both ends, with a bright thread in it | A black piste cannot be light, so its pool is pale |
| Open piste, on the map | Ink: a crisp line, 3.5 m on the ground (never under 1.7 px; 1 px for the rest), with the paper kept clear around it so contours stop short | The lift is the map-maker's sign: a fine line with short strokes across it |
| What to avoid | a soft-edged line over its piste, only along the flat or steep part | |
| Lift | 0.75 px, straight, with a round station at both ends and a soft shadow | A cable: always thinner than a piste |
| Closed | 1.1 px, dotted | |
| Chosen, pointed at, the route | a firm line with an edge: 2.6 px with a white edge, drawn on over a second (pointed at: at once); the route 3 px | |

Soft for the many, firm for the one: what is only there steps into the picture, what was asked about stands on it. Importance is shown by strength of colour and the fine line, not by making everything wide.

Lines far behind what is looked at fade towards the air of the look, as the mountain does.

On the page: one hairline (`--hair`, 1 px) for every divider and panel edge. No second kind of border, no double lines. Signs are drawn with a round 1.6 px stroke on an 18 px grid in controls, and 2 px on the mountain and in the key, where they are smaller against a busy ground. A sign is cut out of the colour of its words, so it follows the look by itself.

## Shapes and sizes

- Spacing in steps of 4 px. The edge of the page is 40 px, 18 px on a phone.
- Corners: 10 px for a panel, 7 px for what sits inside one, half the height for names and numbers. Nothing else is rounded.
- Type: Jost. 13 px names on the mountain (11.5 on a phone), 14 px secondary, 15 px body, 17 to 25 px headings, 34 px figures, 46 and 92 px for the one name and the one number that matter. Weight 300 for the large sizes, 400 for text, 500 to 600 for what is on or chosen. Numbers have equal widths.
- Panels over the picture are glass (`--glass`) with a hairline and a soft shadow. They never get a solid fill: the mountain is the page.

## Controls

There are three kinds, and a new control must be one of them.

| Kind | Looks like | Used for |
|---|---|---|
| Switch | Choices side by side in one glass panel, the one that is on lit | Things that are one of several: board, level, look, pistes or route |
| Sign button | A sign alone, in a glass panel with its neighbours | Actions on the picture: zoom, turn, cameras |
| Text link | Underlined words | Going somewhere or showing more |

A row in a list is a button over its whole width.

Sizes: 34 px high with a mouse; at least 44 px for a finger (38 px inside a switch that has its own panel around it).

## Feedback

Every control answers in the same four ways.

| State | Answer |
|---|---|
| Pointer over it | Words in full ink, a faint fill (`--soft`); a name on the mountain gets a plate and its line a white edge |
| Pressed | 3% smaller for as long as it is held |
| Keyboard focus | A 2 px ring, 3 px away, in gold at night and blue in the light looks |
| On, or chosen | Lit fill in a switch; gold words and a gold line under a row; a plate with a ring around a name |

- Changes take 120 ms; names on the mountain fade over 220 ms; the camera flies for about a second. Nothing bounces. With "reduce motion" set, everything changes at once.
- A choice shows at once in the control; the mountain follows.
- What cannot be used is absent, not grey.
- While data loads, the line under the resort's name says so; when it fails, it says so there in the warning colour, in words. No pop-ups.
- Demos and estimates are labelled as such next to the value.

## When adding something

1. Is it one of the meanings in the colour table? Use that colour. If not, it is ink or dim ink.
2. Is it one of the three controls? If not, reconsider the feature before the control.
3. Use the named colours in `style.css`, never a new hex value inside a rule. A new name gets a value in all three looks.
4. Look at it in the three looks, on a wide screen and at 390 px, in both languages.
