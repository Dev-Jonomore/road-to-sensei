# The pixel scene

`stage.js` draws it, `belts.js` has the belt colors (who wears which is in `shared/rules.js`), and the PNGs are the art.
One pixel in a PNG is one pixel of the picture, and the browser enlarges the finished picture by a whole number, so
everything stays sharp at any size.
See it in every state with `npm run art`.

| File | What's in it |
|---|---|
| `room.png` | 364 x 274. The room without any lamplight. The room itself is the 194 x 194 at x 85, the rest is spare wall and mat for wide and tall screens |
| `glass.png` | The same size. White where weather shows: the glass of the round window |
| `lamp.png` | Two frames of 22 x 38: lit, out |
| `hero.png` | Seven frames of 132 x 136, see below. The belt is in three shades of pure magenta, which `stage.js` turns into the real belt |
| `hero_robot.png` and six more | The same seven frames for everybody else you can be. Their jacket is in three shades of pure cyan, which `stage.js` turns into the real one. The student's sheet has no such code: its cyan edge is light and stays |
| `front.png` | 24 frames of 44 x 60: the eight from the front, each at the white belt, half way and at the top, for a screen that asks who you are: `arrive/`. After changing it, run `python tools/dojo/portraits.py` for the Discord cards |
| `arrive/` | That screen's picture: the front door from inside, on the first evening. See below |
| `cat.png` | Four frames of 36 x 44: watches the lamp, watches you, blows, asleep |
| `cat_drinks.png` | Three frames of 46 x 44: the cat with a straw in the lamp, and the oil on its way up. Wider than the others, because column 33 is where the lamp begins |
| `tux.png` | JoJo's cat Tux in his box. Four frames of 47 x 25: judges you, side-eyes the other cat, asleep, shocked |

Frames of `hero.png`: holds his tea, drinks, sits still, has dozed off (his list is done), sword raised, cut, sword low.
Feet and cushion stand on the bottom row. Column 46 is the middle when he sits.

**Who sits there:** `set({ ..., skin: "robot" })`, or `<PixelScene skin="robot" />`. Without it it's the student. `jacket`, three colors from
light to dark, is only needed for another one than their own in `SKINS` in `outside/people.js`. `heroes.js` has what the scene knows
about each of them, and `shared/skins.js` their names in words. Only the sheet of whoever sits there is loaded, and the one before stays until it's here.
Try them at `/tools/dojo/`.

**A new activity:** add its frames to `hero.png` and the seven other sheets, then a case in `heroPose()` in `stage.js`. Until then it shows him
sitting still.

**The scroll on the wall** is blank in `room.png`. `scroll.js` brushes the activity's kanji from `shared/rules.js` onto it, one to
three characters, in the same brush font as the scrolls beside it.

**The lamp is the timer.** Six panes, a sixth of the oil each, going dark from the top. Its light shrinks with it, but it never
goes out: at `oil: 0` every pane is dark and a small flame is left on the wick.

**Somebody took oil:** `set({ ..., oil: 0.5, drained: true })`. The cat drinks for two seconds, the panes go down to the new level
while it does, and then it looks at you as if nothing had happened.

**Who are you?** `arrive/arrive.js` shows the front door, open, in the rain, and whoever you might be stands in it.
`createArrival(canvas, { who, belt, onEvent })`, then `show("robot")`: the door slides shut, a shadow on the paper, and there he stands.
`enter()` is for "that's me": he comes in, and `{ type: "enters", who }` says when the door is shut behind him. The canvas fills its parent, and the
middle 130 x 190 of the picture is on every screen; above and below is room for words. `room.png` (400 x 300) is clear where the door is open,
`outside.png` lies behind it, `shoes.png` has eight pairs of 10 x 8 for the shelf, in the order of `HEROES`. The door itself, the rain and the light are code.
Whoever stands in the door has their shoes on, so their place on the shelf is empty. Nobody explains that. Try it at `/tools/arrive/`.

The art was made with an image generator, then put on one pixel grid and cleaned up. The neon signs are lettered in
[Misaki](https://littlelimit.net/misaki.htm), a free 8 pixel font.
