# The places outside

Four pictures for each place, and a `places.js` that says where everything is, by name. There is no code in here:
[`../outside/`](../outside/README.md) draws them all.

| File | What's in it |
|---|---|
| `ground.png` | The picture |
| `things.png` | What covers people: rails, lamps, curtains, lit signs |
| `night.png` | The dark, drawn over everything |
| `walk.png` | Green is where the middle between two feet can stand |
| `places.js` | One unit is one pixel of `ground.png` |

**A new place:** a folder like these, its import in `../outside/map.js`, its names and ways in `shared/world.js`, and some people in
`../outside/crowd.js`.

**Every place is 480 x 520.** So people are the same size everywhere. A wide monitor shows 480 x 270 of it, four times
enlarged, and a phone 234 x 507, five times enlarged.

| Folder | What | Where it leads on |
|---|---|---|
| `street/` | In front of the tea houses, between the dojo and the market | `tea_house`, `neighbour_door`, `dojo_steps`, `market_road`, `field_path`, `dark_path` |
| `dojo/` | In front of the dojo, at the top of the street's steps | `dojo_door`, `steps_down`, `grove_path` |
| `market/` | The night market by the water, at the right end of the street | `street_road`, `arcade_door`, `station_steps` |

**A door** that slides open is a line in `doors` in `places.js`, by the name of its spot: see `street/places.js`. `closed` in
`../outside/` lets its curtain down.

## The street

- **The house next door** has its curtain in the code color of the jackets (`curtain_2`; the big one of a closed shop takes its tones from there), so it can take the color of a friend.
  It's teal until then.
- **`field_path` and `dark_path`** are for places that don't exist yet.

## In front of the dojo

Fourteen spots. One can stand in front of each of the three straw dummies, so each can hold one answer of a flashcard.

- **`dummy_cut`:** draw it in place of a dummy that was hit. `offset` counts from that dummy's feet.
- **`track`:** the last train. `things.train` rolls from `enter` to `leave` right after the ground is drawn, and only inside `clip`, or it
  would roll over the steps.
- **`water`** is the pond. There is no bridge, so there is no `gap`.
- **`yard`** stays empty for people who train.
- **The maple hides people** who walk behind its crown, right of the well. They come out again.
- **Narrow on purpose:** the door, the steps, and the way up the quiet rock. Everywhere else two people fit past each other.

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
