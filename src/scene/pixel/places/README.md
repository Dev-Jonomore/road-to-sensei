# The places outside

Six pictures for each place, and a `places.js` that says where everything is, by name. There is no code in here, except in
`grove/` and `fields/`: [`../outside/`](../outside/README.md) draws them all.

| File | What's in it |
|---|---|
| `ground.png` | The picture |
| `things.png` | What covers people: rails, lamps, curtains, lit signs |
| `night.png` | The dark, drawn over everything |
| `snow.png`, `things_snow.png` | What lies on the first two when it snows. `tools/map/snow.py` makes them |
| `walk.png` | Green is where the middle between two feet can stand |
| `places.js` | One unit is one pixel of `ground.png` |

**A new place:** a folder like these, its import in `../outside/map.js`, its names and ways in `shared/world.js`, and some people in
`../outside/crowd.js`.

**Snow:** `python tools/map/snow.py street` lays it, and after a change in `ground.png`, `things.png` or `walk.png` it has to run again. It finds trees, ways and lit
windows by itself. Roofs, steps and ledges are told in [`tools/map/snow.json`](../../../../tools/map/snow.json), and a new place needs its lines there. A place without the two pictures works, too: it snows there, and nothing gets white.

**Every place is 480 x 520.** So people are the same size everywhere. A wide monitor shows 480 x 270 of it, four times
enlarged, and a phone 234 x 507, five times enlarged.

| Folder | What | Where it leads on |
|---|---|---|
| `street/` | In front of the tea houses, between the dojo and the market | `tea_house`, `neighbour_door`, `dojo_steps`, `market_road`, `field_path`, `dark_path` |
| `dojo/` | In front of the dojo, at the top of the street's steps | `dojo_door`, `steps_down`, `grove_path` |
| `market/` | The night market by the water, at the right end of the street | `street_road`, `arcade_door`, `station_steps` |
| `fields/` | The fields behind the railway bridge, at the end of the street's `field_path` | `street_path`, `press_path` |
| `grove/` | The dark bamboo beside the dojo, a maze with a hot spring in its middle | `way_out`, `way_home` |
| `dojo_hall/` | The hall where one trains, indoors. Nobody can walk in there yet, [`../kata/`](../kata/) shows it from close up. `window_snow` in its things is what one sees through the window when it snows | `way_out` |

**A door** that slides open is a line in `doors` in `places.js`, by the name of its spot: see `street/places.js`. `closed` in
`../outside/` lets its curtain down.

## The street

- **The house next door** has its curtain in the code color of the jackets (`curtain_2`; the big one of a closed shop takes its tones from there), so it can take the color of a friend.
  It's teal until then.
- **`dark_path`** is for a place that doesn't exist yet.

## In front of the dojo

Fourteen spots. One can stand in front of each of the three straw dummies, so each can hold one answer of a flashcard.

- **`dummy_cut`:** draw it in place of a dummy that was hit. `offset` counts from that dummy's feet.
- **`track`:** the last train. `things.train` rolls from `enter` to `leave` right after the ground is drawn, and only inside `clip`, or it
  would roll over the steps.
- **`water`** is the pond. There is no bridge, so there is no `gap`.
- **`yard`** stays empty for people who train.
- **The maple hides people** who walk behind its crown, right of the well. They come out again.
- **Narrow on purpose:** the door, the steps, and the way up the quiet rock. Everywhere else two people fit past each other.

## The hall

Fifteen spots. It isn't in `map.js` yet.

- **`teacher` and `fight`** are where the two stand in `../kata/`. The boards are worn there. `floor` stays empty for people who train, and
  `watch_1` to `watch_4` are for whoever looks on.
- **`window`:** rain falls in this box only, right after the ground.
- **`papers`** are the neon of the street behind the paper walls. Draw them with the signs, without them the walls are dim. They may flicker.
- **Somebody goes by outside:** `behind_paper` has two boxes, and `shadow_umbrella` and `shadow_cat` slide through one from side to side,
  each in two steps. Draw them after the paper and only inside the box, then `bars` over them, because the lattice is in front. `../kata/alive.js`
  does all of this for the view from close up.
- **`shoes`** has a pair for each of the eight, so draw those of whoever is in. The old sandals always stand there.
- **`board`** is the calm piece of wall that `../kata/` writes on.
- **Narrow on purpose:** the door, and between the bench and the wall.

## The market

Eighteen spots. Seven people work here: they sell tea, pots, old things, dumplings, vegetables and, from a boat, lamp oil, and one runs
the exchange. The quest board, the umbrellas and the hand cart look after themselves.

- **Sellers** (`seller_...`) have a foot line right behind their counter's, so the counter covers them. They look best when they breathe:
  everything above row 22 sinks by one pixel now and then.
- **Taking turns:** `screens` are the three pictures of the big screen, `fuse` the two of the burning fuse. Both hang on the wall, so
  draw them together with the signs. The exchange is open for as long as the fuse burns.
- **One or the other:** `signposts` lists the signpost as it should be and turned around. And when somebody's cat has been at the `vase`,
  draw `vase_broken` at `shards` instead.
- **The bench:** `seat` is where the feet of somebody who sits on it are.
- **`waters`** are three boxes, because the canal turns a corner here.
- **Signs with a foot line** belong to stalls one can walk around, so sort them in with the things. The others hang on walls.
- **`track`:** the train drives through the dark up there with its lights on, so draw it after the night.
- **The platform is closed.** `station_steps` already fires on the top step.
- **`square`** stays empty for festivals.
- **Narrow on purpose:** the steps to the station, and between the two stools at the dumpling cart.

## The fields

Flooded paddies on the left, carrots and a farmer's hut on the right. It doesn't rain here. Try it at
`/tools/street/?place=fields&from=street_path`, and with `&dark` before the lamps are lit.

| File | What's in it |
|---|---|
| `alive.js` | Puts it together: the light, and the last train |
| `paddies.js` | What the water shows: a moon in each paddy, stars, rings, the lit windows of the train |
| `pull.js` | The beds, and how something comes out of them |
| `hand.js` | How a harvest goes over to the farmer |
| `around.js` | The scarecrow, the farmer, the dog, the kettle and the frogs |

- **It's dark** until somebody has lit it: `lit: ["fields"]` in `createOutside` or `set`. Until then there are only the moons, one's own lamp,
  the window, the stove and the train.
- **The moons** wander with whoever walks. `paddies` has the box of each one, and the water is where `ground.png` has one of the
  `water_colors`, so those may be nowhere else on the ground.
- **The beds** have ten places each. `beds: { bed_1: 4 }` says how many are left. The ones with broad leaves are the radishes.
- **`outside.pull("bed_2")`** walks there, pulls, and puts it on his head. About one in nine is a mole. `outside.pull("bed_2", "radish")` decides it
  from outside: `carrot`, `radish` or `mole`. The event is `pulls`, with `where`, `what` and `left`.
- **The harvest** stays on his head as `carries` and comes along through all the places. When he sits down it stays up there, and when he
  gets up it falls off.
- **The scarecrow** wears the jacket of whoever walks here, and its head turns after him, one step late.
- **A tap on a bed, or E beside it,** pulls: he needn't be sent. `row` in `places.js` is the line he can stand at.
- **The farmer** sleeps, and only opens her eyes for company while she wants something. `locals: { farmer: { wants: "carrot", left: 1 } }` wakes her, and `"heart"` is her thanks.
- **The train** comes every 52 seconds, and drives through all the paddies upside down.
- **`press_path`** is for a place that doesn't exist yet.
- **Narrow on purpose:** the walls between the paddies. People squeeze past each other there.

## The bamboo

A maze that is another one every week, the same for everybody. It has no finished pictures: `growGrove(week)` in `grow.js` puts them
together out of `pieces.png` and `floor.png`, and the snow out of `pieces_snow.png`. Try one at `/tools/street/?place=grove&week=3&from=way_out`.

| File | What's in it |
|---|---|
| `maze.js` | The plan: the ways, what lies in the dead ends, where feet can stand. Only numbers |
| `found.js` | For the first five years, which try makes a good maze, so nobody waits for it. After that it looks by itself |
| `grow.js` | Plants the bamboo along the plan, and gives back what the other places have as files |
| `alive.js` | What moves, and how far a tap leads: as far as the lamp |
| `light.js` | The dark, the lamp, and what else shines |
| `fireflies.js` | Who comes when somebody sits down |
| `spring.js` | The hot spring, the monkeys, and whoever gets in with them |

- **How it works, and nobody says so:** one only sees as far as the lamp. Whoever sits down and waits gets fireflies, and they line up along
  the shortest way. A hand on the wall leads round and round, on purpose. Whoever still runs around after two and a half minutes gets one
  firefly anyway.
- **The week** counts from Monday, December 28, 2026, in UTC, unless `createOutside` gets another number.
- **Every week there are** `drinks_machine`, `signpost`, `sleeping_cat`, `frog`, `one_sandal`, `radish`, `dead_lantern` and
  `other_sandal`. `mushrooms`, `lost_umbrella`, `kite` and `ball` only when there are enough dead ends.
- **`bathes`** is the event for the towel: he's in the water, and has one on his head. It's called `towel` in `ON_HEADS`.
- **`flat_rock`:** `arrived` there is the moment to ask what he leaves behind. What lies there is `gift`, also later with `outside.set({ gift })`.
- **`way_home`** is only open from the inside.
- **After a change in `maze.js`** the tries in `found.js` may not fit any more. Nothing breaks: it goes on looking from there, which takes longer.
